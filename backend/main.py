from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import io
import logging

import cv2  # type: ignore
import numpy as np
from PIL import Image

# ロガーの設定
logger = logging.getLogger(__name__)
logger.setLevel(logging.DEBUG)


class AnswerMeta(BaseModel):
  majorNumber: Optional[int] = None
  questionNumber: int


class TemplateMeta(BaseModel):
  answers: List[AnswerMeta] = []


class NormalizedBox(BaseModel):
  id: str
  majorNumber: Optional[int] = None
  questionNumber: int
  xNorm: float
  yNorm: float
  widthNorm: float
  heightNorm: float


class AutoLayoutResponse(BaseModel):
  layoutType: str = "question-layout"
  normalizedBoxes: List[NormalizedBox]


app = FastAPI(title="Digital Scoring Backend", version="0.1.0")

app.add_middleware(
  CORSMiddleware,
  allow_origins=["*"],
  allow_credentials=True,
  allow_methods=["*"],
  allow_headers=["*"],
)


def _load_image_to_gray_bytes(data: bytes) -> np.ndarray:
  """バイト列からグレースケール画像(np.ndarray)を生成"""
  image = Image.open(io.BytesIO(data)).convert("L")
  return np.array(image)


def _cluster_lines(lines: np.ndarray, orientation: str, threshold: int = 5) -> List[int]:
  """
  近接する線（座標が近い）をクラスタリングして代表座標を返す
  より高度なクラスタリングアルゴリズムを使用
  """
  if lines is None or len(lines) == 0:
    return []

  coords = []
  for line in lines:
    x1, y1, x2, y2 = line[0]
    if orientation == 'horizontal':
      # 水平線のY座標（始点と終点の平均）
      coords.append((y1 + y2) / 2.0)
    else:  # 'vertical'
      # 垂直線のX座標（始点と終点の平均）
      coords.append((x1 + x2) / 2.0)

  if not coords:
    return []

  coords.sort()
  
  # DBSCAN風のクラスタリング（より高度）
  clustered_coords: List[float] = []
  current_cluster: List[float] = []
  
  for c in coords:
    if not current_cluster:
      current_cluster.append(c)
    elif c - current_cluster[-1] <= threshold:
      # 同じクラスタに追加
      current_cluster.append(c)
    else:
      # 新しいクラスタを開始（前のクラスタの中央値を保存）
      if current_cluster:
        clustered_coords.append(sum(current_cluster) / len(current_cluster))
      current_cluster = [c]
  
  # 最後のクラスタを追加
  if current_cluster:
    clustered_coords.append(sum(current_cluster) / len(current_cluster))
  
  return [int(c) for c in clustered_coords]


def _calculate_grid_regularity(rects: List[tuple[int, int, int, int]]) -> float:
  """
  グリッドの規則性を計算（0.0〜1.0）
  1.0に近いほど規則的なグリッド
  """
  if len(rects) < 2:
    return 0.0
  
  # 各矩形の中心点を取得
  centers = [(x + w/2, y + h/2) for x, y, w, h in rects]
  
  # X座標とY座標を分離
  x_coords = [c[0] for c in centers]
  y_coords = [c[1] for c in centers]
  
  # 隣接する矩形間の距離の一貫性を計算
  x_coords_sorted = sorted(set(x_coords))
  y_coords_sorted = sorted(set(y_coords))
  
  # X方向の間隔の一貫性
  x_intervals = []
  for i in range(len(x_coords_sorted) - 1):
    x_intervals.append(x_coords_sorted[i+1] - x_coords_sorted[i])
  
  # Y方向の間隔の一貫性
  y_intervals = []
  for i in range(len(y_coords_sorted) - 1):
    y_intervals.append(y_coords_sorted[i+1] - y_coords_sorted[i])
  
  # 間隔の標準偏差が小さいほど規則的
  def _coefficient_of_variation(values: List[float]) -> float:
    if not values or len(values) < 2:
      return 0.0
    mean = sum(values) / len(values)
    if mean == 0:
      return 1.0
    variance = sum((v - mean) ** 2 for v in values) / len(values)
    std_dev = variance ** 0.5
    return std_dev / mean if mean > 0 else 1.0
  
  x_cv = _coefficient_of_variation(x_intervals) if x_intervals else 1.0
  y_cv = _coefficient_of_variation(y_intervals) if y_intervals else 1.0
  
  # 変動係数が小さいほど規則的（1.0から引いて正規化）
  regularity = 1.0 - min(1.0, (x_cv + y_cv) / 2.0)
  return max(0.0, regularity)


def _detect_rectangles(gray: np.ndarray) -> List[tuple[int, int, int, int]]:
  """
  長方形検出（複数手法を組み合わせてより多くの候補を取得）
  - 手法1: 輪郭抽出ベース（改善版）
  - 手法2: 水平線・垂直線の交点からグリッドを構築（改善版）
  - 手法3: モルフォロジー演算による改善
  - 手法4: 複数スケールでの検出
  """
  h, w = gray.shape[:2]
  rects: List[tuple[int, int, int, int]] = []

  # === 前処理の改善 ===
  # 複数のスケールで検出を試行（より小さな枠も検出可能に）
  scales = [1.0, 0.8, 1.2]  # 元のサイズ、縮小、拡大
  
  for scale in scales:
    if scale != 1.0:
      scaled_w = int(w * scale)
      scaled_h = int(h * scale)
      scaled_gray = cv2.resize(gray, (scaled_w, scaled_h), interpolation=cv2.INTER_AREA)
    else:
      scaled_gray = gray
      scaled_w, scaled_h = w, h
    
    # === 手法1: 輪郭抽出ベース（改善版） ===
    # 複数の前処理手法を試行
    blur = cv2.GaussianBlur(scaled_gray, (5, 5), 0)
    
    # 適応的閾値処理（複数のパラメータを試行）
    thresh_methods = [
      cv2.adaptiveThreshold(blur, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 15, 10),
      cv2.adaptiveThreshold(blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 15, 10),
    ]
    
    for thresh in thresh_methods:
      # モルフォロジー演算の改善（複数のカーネルサイズを試行）
      kernels = [
        np.ones((3, 3), np.uint8),
        np.ones((5, 5), np.uint8),
      ]
      
      for kernel in kernels:
        closed = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel, iterations=2)
        # オープニング演算でノイズ除去
        opened = cv2.morphologyEx(closed, cv2.MORPH_OPEN, kernel, iterations=1)

        contours, _ = cv2.findContours(
          opened, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )

        # 面積の最小値（スケールに応じて調整）
        min_area = (scaled_w * scaled_h) * 0.0001

        for cnt in contours:
          area = cv2.contourArea(cnt)
          if area < min_area:
            continue

          peri = cv2.arcLength(cnt, True)
          # 近似の閾値を緩和（0.02 → 0.04）
          approx = cv2.approxPolyDP(cnt, 0.04 * peri, True)

          # 3〜8頂点の輪郭を候補とする（より柔軟に）
          if len(approx) < 3 or len(approx) > 8:
            continue

          x, y, ww, hh = cv2.boundingRect(approx)
          
          # スケールを元のサイズに戻す
          if scale != 1.0:
            x = int(x / scale)
            y = int(y / scale)
            ww = int(ww / scale)
            hh = int(hh / scale)

          # 縦長の四角形は回答欄にならないので除外（幅 < 高さ のもの）
          if hh > ww:
            continue

          # 最小サイズの制限（小さすぎるノイズを除外）
          # 解答欄はある程度のサイズがあるはず（幅30px、高さ20px以上）
          if ww < 30 or hh < 20:
            continue

          # アスペクト比のフィルタ（横長のみ、ただし極端に横長すぎるものも除外）
          # 解答欄は1:1〜6:1程度の横長が妥当
          aspect = ww / float(hh) if hh != 0 else 0
          if aspect < 1.0 or aspect > 6.0:
            continue

          # 画面の30%以上の大きさのものは除外（表のセルとしては大きすぎる）
          if ww > w * 0.3 or hh > h * 0.3:
            continue

          # 面積の範囲チェック（画像全体の0.01%〜3%程度が妥当）
          rect_area = ww * hh
          image_area = w * h
          area_ratio = rect_area / float(image_area) if image_area > 0 else 0
          if area_ratio < 0.0001 or area_ratio > 0.03:
            continue

          rects.append((x, y, ww, hh))

  # === 手法2: 水平線・垂直線の交点からグリッドを構築（改善版） ===
  # 元のサイズでグリッド検出（スケールは輪郭抽出のみに適用）
  blur_original = cv2.GaussianBlur(gray, (5, 5), 0)
  
  # 複数のエッジ検出パラメータを試行
  edge_params = [
    (30, 100),   # 標準
    (50, 150),   # より強いエッジ
    (20, 80),    # より弱いエッジも検出
  ]
  
  for low_threshold, high_threshold in edge_params:
    edges = cv2.Canny(blur_original, low_threshold, high_threshold)
    
    # 水平線検出（HoughLinesP）- 複数のパラメータを試行
    hough_params = [
      (int(w * 0.15), int(w * 0.1), 30),   # 標準
      (int(w * 0.12), int(w * 0.08), 40),  # より薄い線も検出
      (int(w * 0.18), int(w * 0.12), 25),  # より長い線のみ
    ]
    
    for h_threshold, h_min_length, h_max_gap in hough_params:
      horizontal_lines = cv2.HoughLinesP(
        edges, 1, np.pi / 180, threshold=h_threshold,
        minLineLength=h_min_length,
        maxLineGap=h_max_gap
      )
      
      # 垂直線検出
      v_threshold = int(h * (h_threshold / w))
      v_min_length = int(h * (h_min_length / w))
      vertical_lines = cv2.HoughLinesP(
        edges, 1, np.pi / 180, threshold=v_threshold,
        minLineLength=v_min_length,
        maxLineGap=h_max_gap
      )

      if horizontal_lines is not None and vertical_lines is not None and len(horizontal_lines) > 0 and len(vertical_lines) > 0:
        # 改善されたクラスタリングを使用
        h_y_coords = _cluster_lines(horizontal_lines, 'horizontal', threshold=5)
        v_x_coords = _cluster_lines(vertical_lines, 'vertical', threshold=5)
        
        # グリッドセルを生成（隣接する線の間隔が適切な場合のみ）
        for i in range(len(h_y_coords) - 1):
          for j in range(len(v_x_coords) - 1):
            y1, y2 = h_y_coords[i], h_y_coords[i + 1]
            x1, x2 = v_x_coords[j], v_x_coords[j + 1]
            
            cell_h = abs(y2 - y1)
            cell_w = abs(x2 - x1)
            
            # 縦長のセルは除外（回答欄にならない）
            if cell_h > cell_w:
              continue
            
            # 最小サイズの制限
            if cell_w < 30 or cell_h < 20:
              continue
            
            # アスペクト比のチェック（1:1〜6:1程度）
            cell_aspect = cell_w / float(cell_h) if cell_h != 0 else 0
            if cell_aspect < 1.0 or cell_aspect > 6.0:
              continue
            
            # 画面の30%以下のサイズ
            if cell_w < w * 0.3 and cell_h < h * 0.3:
              # 面積の範囲チェック
              cell_area = cell_w * cell_h
              image_area = w * h
              area_ratio = cell_area / float(image_area) if image_area > 0 else 0
              if 0.0001 <= area_ratio <= 0.03:
                rects.append((min(x1, x2), min(y1, y2), cell_w, cell_h))

  # 重複除去（IoU が高いものは統合）
  def _iou(rect1: tuple[int, int, int, int], rect2: tuple[int, int, int, int]) -> float:
    x1, y1, w1, h1 = rect1
    x2, y2, w2, h2 = rect2
    
    xi1 = max(x1, x2)
    yi1 = max(y1, y2)
    xi2 = min(x1 + w1, x2 + w2)
    yi2 = min(y1 + h1, y2 + h2)
    
    inter_area = max(0, xi2 - xi1) * max(0, yi2 - yi1)
    box1_area = w1 * h1
    box2_area = w2 * h2
    union_area = box1_area + box2_area - inter_area
    
    return inter_area / union_area if union_area > 0 else 0

  # 重複除去（IoU > 0.7 の場合は統合）
  filtered_rects: List[tuple[int, int, int, int]] = []
  for rect in rects:
    is_duplicate = False
    for existing in filtered_rects:
      if _iou(rect, existing) > 0.7:
        is_duplicate = True
        break
    if not is_duplicate:
      filtered_rects.append(rect)

  if not filtered_rects:
    return []

  # === サイズの一貫性でフィルタリング ===
  # 解答欄は似たようなサイズのはずなので、中央値から大きく外れるものを除外
  areas = [r[2] * r[3] for r in filtered_rects]
  areas_sorted = sorted(areas)
  median_area = areas_sorted[len(areas_sorted) // 2]
  
  # 中央値の0.3倍〜3倍の範囲内のものだけを残す
  size_filtered: List[tuple[int, int, int, int]] = []
  for rect in filtered_rects:
    rect_area = rect[2] * rect[3]
    if median_area * 0.3 <= rect_area <= median_area * 3.0:
      size_filtered.append(rect)

  if not size_filtered:
    # サイズフィルタで全部消えた場合は元のリストを使う
    size_filtered = filtered_rects

  # === 位置の一貫性でフィルタリング（グリッド状に整列しているか）改善版 ===
  # グリッドの規則性スコアを計算して、より規則的なセットを優先
  
  def _get_center(rect: tuple[int, int, int, int]) -> tuple[float, float]:
    x, y, ww, hh = rect
    return (x + ww / 2.0, y + hh / 2.0)
  
  # 各枠の中心点を取得
  centers = [_get_center(r) for r in size_filtered]
  
  # 各中心点から、最も近い他の中心点までの距離を計算
  min_distances: List[float] = []
  for i, center in enumerate(centers):
    min_dist = float('inf')
    for j, other_center in enumerate(centers):
      if i != j:
        dx = center[0] - other_center[0]
        dy = center[1] - other_center[1]
        dist = (dx * dx + dy * dy) ** 0.5
        min_dist = min(min_dist, dist)
    min_distances.append(min_dist)
  
  # 最小距離の中央値を計算
  if min_distances and len(size_filtered) >= 2:
    min_dist_sorted = sorted(min_distances)
    median_min_dist = min_dist_sorted[len(min_dist_sorted) // 2]
    
    # グリッドの規則性スコアを計算
    regularity_score = _calculate_grid_regularity(size_filtered)
    
    # 規則性が低い場合は、より厳しいフィルタリングを適用
    if regularity_score < 0.5:
      # 規則性が低い場合：より厳しくフィルタリング
      position_filtered: List[tuple[int, int, int, int]] = []
      for i, rect in enumerate(size_filtered):
        min_dist = min_distances[i]
        # より厳しい条件：中央値の0.7倍〜2.0倍の範囲内
        if median_min_dist * 0.7 <= min_dist <= median_min_dist * 2.0:
          position_filtered.append(rect)
      
      if position_filtered and len(position_filtered) >= 2:
        size_filtered = position_filtered
    else:
      # 規則性が高い場合：より緩いフィルタリング
      position_filtered: List[tuple[int, int, int, int]] = []
      for i, rect in enumerate(size_filtered):
        min_dist = min_distances[i]
        # 緩い条件：中央値の0.3倍〜4.0倍の範囲内
        if median_min_dist * 0.3 <= min_dist <= median_min_dist * 4.0:
          position_filtered.append(rect)
      
      if position_filtered:
        size_filtered = position_filtered

  # 上から下・左から右に並び替え
  size_filtered.sort(key=lambda r: (r[1], r[0]))
  return size_filtered


@app.post("/layout/auto-detect", response_model=AutoLayoutResponse)
async def auto_detect_layout(
  image: UploadFile = File(...),
  templateMeta: Optional[str] = Form(None),
):
  """
  枠の自動検出API（ベータ版）
  - 画像から長方形候補をざっくり検出
  - templateMeta.answers があれば、その数に合わせて先頭から順に対応付け
    （数が合わない場合は、検出数かテンプレ数の少ない方に合わせる）
  """
  raw = await image.read()
  gray = _load_image_to_gray_bytes(raw)
  h, w = gray.shape[:2]

  rects = _detect_rectangles(gray)

  answers: List[AnswerMeta] = []
  if templateMeta:
    try:
      meta = TemplateMeta.model_validate_json(templateMeta)
      answers = meta.answers
    except Exception:
      # パース失敗時はテンプレなし扱い
      answers = []

  # 最終フィルタリング：縦長のものを確実に除外
  # （_detect_rectangles内でフィルタリングしているが、念のため再度チェック）
  filtered_rects: List[tuple[int, int, int, int]] = []
  for x, y, ww, hh in rects:
    # 縦長（高さ > 幅）のものは確実に除外
    if hh > ww:
      continue
    # アスペクト比が1.0未満（縦長）のものも除外
    aspect = ww / float(hh) if hh != 0 else 0
    if aspect < 1.0:
      continue
    filtered_rects.append((x, y, ww, hh))

  # 対応させる件数
  n = min(len(filtered_rects), len(answers)) if answers else len(filtered_rects)

  normalized_boxes: List[NormalizedBox] = []

  for idx in range(n):
    x, y, ww, hh = filtered_rects[idx]

    # デバッグ用：縦長チェック（念のため）
    if hh > ww:
      print(f"WARNING: 縦長の枠が検出されました: ww={ww}, hh={hh}, aspect={ww/float(hh) if hh > 0 else 0}")
      continue

    if answers:
      a = answers[idx]
      major = a.majorNumber
      qnum = a.questionNumber
    else:
      major = None
      qnum = idx + 1

    # 正規化座標を計算（0-1の範囲にクランプ）
    x_norm = max(0.0, min(1.0, x / float(w)))
    y_norm = max(0.0, min(1.0, y / float(h)))
    width_norm = max(0.0, min(1.0, ww / float(w)))
    height_norm = max(0.0, min(1.0, hh / float(h)))
    
    # 座標が画像の範囲を超えないようにする
    if x_norm + width_norm > 1.0:
      width_norm = 1.0 - x_norm
    if y_norm + height_norm > 1.0:
      height_norm = 1.0 - y_norm

    normalized_boxes.append(
      NormalizedBox(
        id=f"auto-{idx}",
        majorNumber=major,
        questionNumber=qnum,
        xNorm=x_norm,
        yNorm=y_norm,
        widthNorm=width_norm,
        heightNorm=height_norm,
      )
    )

  return AutoLayoutResponse(normalizedBoxes=normalized_boxes)


@app.post("/layout/similar-detect", response_model=AutoLayoutResponse)
async def detect_similar_boxes(
  image: UploadFile = File(...),
  templateBoxes: str = Form(...),  # JSON文字列: [{xNorm, yNorm, widthNorm, heightNorm}, ...]
  existingBoxes: Optional[str] = Form(None),  # 既存の枠（重複チェック用・初期版ではほぼ未使用）
  similarityThreshold: float = Form(0.7),  # 類似度の閾値（0-1）
):
  """
  既存の枠をテンプレートとして、類似した形状の枠を検出（初期のシンプル版）
  - templateBoxes: 既存の枠の正規化座標の配列（JSON）
  - existingBoxes: 既存の枠（将来用。ここでは主にログ用途）
  - similarityThreshold: 類似度の閾値（デフォルト0.7）
  """
  raw = await image.read()
  gray = _load_image_to_gray_bytes(raw)
  h, w = gray.shape[:2]

  # テンプレート枠をパース
  import json
  try:
    template_boxes = json.loads(templateBoxes)
    if not template_boxes or len(template_boxes) == 0:
      logger.warning("テンプレート枠が提供されていません")
      return AutoLayoutResponse(normalizedBoxes=[])
  except Exception as e:
    logger.error(f"テンプレート枠のパースに失敗: {e}")
    return AutoLayoutResponse(normalizedBoxes=[])

  # 既存の枠をパース（ログ用途のみ・厳密な重複判定はフロント側で実施）
  existing_boxes_list: List[dict] = []
  if existingBoxes:
    try:
      existing_boxes_list = json.loads(existingBoxes)
    except Exception:
      pass  # パース失敗時は無視

  logger.info(
    f"類似形状検出(シンプル版) テンプレート枠数: {len(template_boxes)}, "
    f"既存枠数: {len(existing_boxes_list)}, 類似度閾値: {similarityThreshold}"
  )

  detected_boxes: List[tuple[int, int, int, int]] = []

  # 各テンプレート枠に対して類似形状を検出
  for template_box in template_boxes:
    x_norm = template_box.get("xNorm", 0)
    y_norm = template_box.get("yNorm", 0)
    width_norm = template_box.get("widthNorm", 0)
    height_norm = template_box.get("heightNorm", 0)

    # 正規化座標をピクセル座標に変換
    template_x = int(x_norm * w)
    template_y = int(y_norm * h)
    template_w = int(width_norm * w)
    template_h = int(height_norm * h)

    # テンプレート領域を抽出
    if (
      template_x < 0
      or template_y < 0
      or template_x + template_w > w
      or template_y + template_h > h
    ):
      continue

    template_roi = gray[template_y : template_y + template_h, template_x : template_x + template_w]

    if template_roi.size == 0:
      continue

    # === スケールの安全な制限（高速化目的） ===
    # ベースとなるスケール候補（初期のシンプル版相当）
    base_scales = [0.8, 1.0, 1.2]

    # テンプレートの大きさと画像サイズから、現実的なスケール範囲を計算
    # - 小さすぎるテンプレートは 1.0 より小さいスケールをあまり試さない
    # - すでに大きめのテンプレートは 1.0 より大きいスケールをあまり試さない
    min_scale_safe = max(0.6, max(10.0 / max(template_w, 1), 10.0 / max(template_h, 1)))
    max_scale_safe = min(1.4, min(w / max(template_w, 1), h / max(template_h, 1)))

    # ベーススケールから安全範囲内のものだけ採用
    scales = [s for s in base_scales if min_scale_safe <= s <= max_scale_safe]
    if not scales:
      # すべて外れてしまった場合は、1.0 を最低限試す
      scales = [1.0]

    logger.debug(
      f"テンプレート x={template_x}, y={template_y}, w={template_w}, h={template_h}, "
      f"min_scale_safe={min_scale_safe:.2f}, max_scale_safe={max_scale_safe:.2f}, "
      f"scales={scales}"
    )

    for scale in scales:
      scaled_w = int(template_w * scale)
      scaled_h = int(template_h * scale)

      # スケールが小さすぎる、または大きすぎる場合はスキップ
      if scaled_w < 10 or scaled_h < 10 or scaled_w > w or scaled_h > h:
        continue

      # テンプレートをリサイズ
      scaled_template = cv2.resize(template_roi, (scaled_w, scaled_h), interpolation=cv2.INTER_AREA)

      # テンプレートマッチングを実行
      result = cv2.matchTemplate(gray, scaled_template, cv2.TM_CCOEFF_NORMED)

      # 閾値以上の類似度を持つ領域を検出
      locations = np.where(result >= similarityThreshold)

      for pt in zip(*locations[::-1]):  # x, yの順に変換
        match_x, match_y = pt

        # テンプレート自体の位置を除外（テンプレートの位置に近い場合はスキップ）
        template_center_x = template_x + template_w / 2
        template_center_y = template_y + template_h / 2
        match_center_x = match_x + scaled_w / 2
        match_center_y = match_y + scaled_h / 2

        distance = ((match_center_x - template_center_x) ** 2 + (match_center_y - template_center_y) ** 2) ** 0.5
        template_diagonal = (template_w**2 + template_h**2) ** 0.5
        if distance < template_diagonal * 0.1:
          # テンプレート自体の位置なのでスキップ
          continue

        # 既に検出済みの枠と大きく重なっていないかを簡易チェック（IoU）
        is_duplicate = False
        for existing in detected_boxes:
          ex, ey, ew, eh = existing

          xi1 = max(match_x, ex)
          yi1 = max(match_y, ey)
          xi2 = min(match_x + scaled_w, ex + ew)
          yi2 = min(match_y + scaled_h, ey + eh)
          inter_area = max(0, xi2 - xi1) * max(0, yi2 - yi1)
          box1_area = scaled_w * scaled_h
          box2_area = ew * eh
          union_area = box1_area + box2_area - inter_area
          iou = inter_area / union_area if union_area > 0 else 0

          # 初期版に近い、ゆるめの重複判定（ほぼ完全に重なっている場合のみ除外）
          if iou > 0.7:
            is_duplicate = True
            break

        if not is_duplicate:
          detected_boxes.append((match_x, match_y, scaled_w, scaled_h))

  logger.info(f"類似形状検出(シンプル版): {len(detected_boxes)}個の枠を検出")
  
  # 正規化座標に変換
  normalized_boxes: List[NormalizedBox] = []
  for idx, (x, y, ww, hh) in enumerate(detected_boxes):
    x_norm = max(0.0, min(1.0, x / float(w)))
    y_norm = max(0.0, min(1.0, y / float(h)))
    width_norm = max(0.0, min(1.0, ww / float(w)))
    height_norm = max(0.0, min(1.0, hh / float(h)))
    
    if x_norm + width_norm > 1.0:
      width_norm = 1.0 - x_norm
    if y_norm + height_norm > 1.0:
      height_norm = 1.0 - y_norm
    
    normalized_boxes.append(
      NormalizedBox(
        id=f"similar-{idx}",
        majorNumber=None,
        questionNumber=idx + 1,
        xNorm=x_norm,
        yNorm=y_norm,
        widthNorm=width_norm,
        heightNorm=height_norm,
      )
    )
  
  return AutoLayoutResponse(normalizedBoxes=normalized_boxes)


if __name__ == "__main__":
  import uvicorn
  
  # ログ設定
  logging.basicConfig(
    level=logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    datefmt='%Y-%m-%d %H:%M:%S'
  )

  uvicorn.run(
    "main:app",  # 文字列形式で指定（reload有効化のため）
    host="0.0.0.0", 
    port=8000,
    log_level="debug",  # uvicornのログレベルをdebugに設定
    reload=True  # 開発時: コード変更を自動検出して再起動
  )





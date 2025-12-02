from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import io

import cv2  # type: ignore
import numpy as np
from PIL import Image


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


def _detect_rectangles(gray: np.ndarray) -> List[tuple[int, int, int, int]]:
  """
  長方形検出（複数手法を組み合わせてより多くの候補を取得）
  - 手法1: 輪郭抽出ベース（従来）
  - 手法2: 水平線・垂直線の交点からグリッドを構築
  """
  h, w = gray.shape[:2]
  rects: List[tuple[int, int, int, int]] = []

  # === 手法1: 輪郭抽出ベース（パラメータを緩和） ===
  blur = cv2.GaussianBlur(gray, (5, 5), 0)
  thresh = cv2.adaptiveThreshold(
    blur, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 15, 10
  )

  kernel = np.ones((3, 3), np.uint8)
  closed = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel, iterations=2)

  contours, _ = cv2.findContours(
    closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
  )

  # 面積の最小値をもっと小さく（0.01% = 0.0001）
  min_area = (w * h) * 0.0001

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

    # 縦長の四角形は回答欄にならないので除外（幅 < 高さ のもの）
    if hh > ww:
      continue

    # 最小サイズの制限（小さすぎるノイズを除外）
    # 解答欄はある程度のサイズがあるはず（幅30px、高さ20px以上）
    if ww < 30 or hh < 20:
      continue

    # アスペクト比のフィルタ（横長のみ、ただし極端に横長すぎるものも除外）
    # 解答欄は1:1〜6:1程度の横長が妥当（10倍は大きすぎる）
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

  # === 手法2: 水平線・垂直線の交点からグリッドを構築 ===
  # エッジ検出（より細かい線も検出できるようにパラメータ調整）
  edges = cv2.Canny(blur, 30, 100)
  
  # 水平線検出（HoughLinesP）- パラメータを調整して薄い線も検出
  horizontal_lines = cv2.HoughLinesP(
    edges, 1, np.pi / 180, threshold=int(w * 0.15),  # 閾値を下げて薄い線も検出
    minLineLength=int(w * 0.1),  # 最小長さを短く
    maxLineGap=30  # ギャップを少し大きく（途切れた線も検出）
  )
  
  # 垂直線検出
  vertical_lines = cv2.HoughLinesP(
    edges, 1, np.pi / 180, threshold=int(h * 0.15),  # 閾値を下げて薄い線も検出
    minLineLength=int(h * 0.1),  # 最小長さを短く
    maxLineGap=30  # ギャップを少し大きく
  )

  if horizontal_lines is not None and vertical_lines is not None:
    # 水平線と垂直線の交点からグリッドセルを生成
    h_lines = [line[0] for line in horizontal_lines]
    v_lines = [line[0] for line in vertical_lines]
    
    # 水平線のY座標をクラスタリング（近いY座標を統合）
    h_y_coords_raw = []
    for line in h_lines:
      # 水平線のY座標（始点と終点の平均）
      y_avg = (line[1] + line[3]) / 2.0
      h_y_coords_raw.append(y_avg)
    
    # Y座標をソートして、近い座標を統合（5ピクセル以内は同じ線とみなす）
    h_y_coords_raw.sort()
    h_y_coords: List[float] = []
    for y in h_y_coords_raw:
      if not h_y_coords or abs(y - h_y_coords[-1]) > 5:
        h_y_coords.append(y)
    
    # 垂直線のX座標をクラスタリング（近いX座標を統合）
    v_x_coords_raw = []
    for line in v_lines:
      # 垂直線のX座標（始点と終点の平均）
      x_avg = (line[0] + line[2]) / 2.0
      v_x_coords_raw.append(x_avg)
    
    # X座標をソートして、近い座標を統合（5ピクセル以内は同じ線とみなす）
    v_x_coords_raw.sort()
    v_x_coords: List[float] = []
    for x in v_x_coords_raw:
      if not v_x_coords or abs(x - v_x_coords[-1]) > 5:
        v_x_coords.append(x)
    
    # グリッドセルを生成（隣接する線の間隔が適切な場合のみ）
    for i in range(len(h_y_coords) - 1):
      for j in range(len(v_x_coords) - 1):
        y1, y2 = int(h_y_coords[i]), int(h_y_coords[i + 1])
        x1, x2 = int(v_x_coords[j]), int(v_x_coords[j + 1])
        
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

  # === 位置の一貫性でフィルタリング（グリッド状に整列しているか） ===
  # 解答欄は規則的に並んでいるはずなので、不規則な位置のものを除外
  # 方法：各枠の中心点が、他の枠の中心点と近い距離にあるかチェック
  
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
  if min_distances:
    min_dist_sorted = sorted(min_distances)
    median_min_dist = min_dist_sorted[len(min_dist_sorted) // 2]
    
    # 最小距離が中央値の0.5倍以下のものは「孤立しすぎている」ので除外
    # ただし、中央値の3倍以上離れているものも「変な位置」として除外
    position_filtered: List[tuple[int, int, int, int]] = []
    for i, rect in enumerate(size_filtered):
      min_dist = min_distances[i]
      # 適度に近い他の枠がある（グリッド状に並んでいる）ものを残す
      if median_min_dist * 0.5 <= min_dist <= median_min_dist * 3.0:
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


if __name__ == "__main__":
  import uvicorn

  uvicorn.run(app, host="0.0.0.0", port=8000)





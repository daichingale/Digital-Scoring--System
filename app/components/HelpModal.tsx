'use client';

import { useState } from 'react';
import Link from 'next/link';

export function HelpModal() {
  const [isOpen, setIsOpen] = useState(false);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="text-lg text-[#a0a0a0] hover:text-[#ff764d] transition-colors"
        title="使い方ガイド"
      >
        ？
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="bg-[#252525] border border-[#3a3a3a] rounded-lg max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#3a3a3a] bg-[#1a1a1a] flex-shrink-0">
          <h2 className="text-lg font-semibold text-[#e0e0e0]">使い方ガイド</h2>
          <button
            onClick={() => setIsOpen(false)}
            className="text-[#707070] hover:text-[#e0e0e0] text-2xl transition-colors"
          >
            ×
          </button>
        </div>

        {/* コンテンツエリア（スクロール可能） */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* 基本の使い方 */}
          <section className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-4 space-y-3">
            <h3 className="text-base font-semibold text-[#e0e0e0] border-b border-[#3a3a3a] pb-2">
              基本の使い方
            </h3>
            <div className="space-y-3 text-sm text-[#a0a0a0]">
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">1. 解答テンプレートを作成</h4>
                <p className="ml-4 text-xs">
                  「解答テンプレート」ページで、テストの正解を登録します。手動入力、Excel/Word/PDFからの自動生成、Excelテンプレートのダウンロード・編集・アップロードが可能です。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">2. 解答用紙をアップロード</h4>
                <p className="ml-4 text-xs">
                  「採点」ページで、学生の解答用紙（画像またはPDF）をアップロードします。PDFの場合は自動的にページごとに分割されます。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">3. レイアウトを設定</h4>
                <p className="ml-4 text-xs">
                  レイアウト編集モードで、各問題の解答欄の位置を設定します。「自動検出（ベータ）」ボタンで自動検出も可能です。設定したレイアウトはテンプレートとして保存し、他の画像にも適用できます。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">4. 自動採点</h4>
                <p className="ml-4 text-xs">
                  採点モードに切り替え、「OCR実行」ボタンで解答を読み取り、自動採点を実行します。結果は自動的に保存され、手動で修正も可能です。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">5. 結果を確認・エクスポート</h4>
                <p className="ml-4 text-xs">
                  「採点結果一覧」ページで、すべての採点結果を確認できます。CSV、Excel、PDF形式でエクスポートも可能です。
                </p>
              </div>
            </div>
          </section>

          {/* レイアウト編集のコツ */}
          <section className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-4 space-y-3">
            <h3 className="text-base font-semibold text-[#e0e0e0] border-b border-[#3a3a3a] pb-2">
              レイアウト編集のコツ
            </h3>
            <div className="space-y-2 text-sm text-[#a0a0a0]">
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">自動検出を使う</h4>
                <p className="ml-4 text-xs">
                  「自動検出（ベータ）」ボタンで、解答欄の位置を自動検出できます。検出後、必要に応じて手動で調整してください。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">ダブルクリックで枠を作成</h4>
                <p className="ml-4 text-xs">
                  画像の空いている場所をダブルクリックしてからドラッグすると、新しい解答枠を作成できます。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">複数選択とコピー</h4>
                <p className="ml-4 text-xs">
                  ドラッグで複数の枠を選択できます。Ctrl+C（Cmd+C）でコピー、Ctrl+V（Cmd+V）で貼り付けが可能です。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">レイアウトテンプレート</h4>
                <p className="ml-4 text-xs">
                  一度設定したレイアウトは「テンプレートとして保存」で保存し、他の画像に「レイアウトを適用」で再利用できます。スキャン時のズレは「オフセット調整」で補正できます。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">問番号の編集</h4>
                <p className="ml-4 text-xs">
                  枠をダブルクリックすると、問番号を直接編集できます。Enterで確定、Escでキャンセルです。
                </p>
              </div>
            </div>
          </section>

          {/* ショートカットキー */}
          <section className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-4 space-y-3">
            <h3 className="text-base font-semibold text-[#e0e0e0] border-b border-[#3a3a3a] pb-2">
              ショートカットキー
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[#a0a0a0] text-xs">前の画像</span>
                  <kbd className="px-2 py-1 bg-[#252525] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0] font-mono">
                    ←
                  </kbd>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#a0a0a0] text-xs">次の画像</span>
                  <kbd className="px-2 py-1 bg-[#252525] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0] font-mono">
                    →
                  </kbd>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#a0a0a0] text-xs">枠をコピー</span>
                  <kbd className="px-2 py-1 bg-[#252525] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0] font-mono">
                    Ctrl+C
                  </kbd>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#a0a0a0] text-xs">枠を貼り付け</span>
                  <kbd className="px-2 py-1 bg-[#252525] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0] font-mono">
                    Ctrl+V
                  </kbd>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[#a0a0a0] text-xs">枠を削除</span>
                  <kbd className="px-2 py-1 bg-[#252525] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0] font-mono">
                    Delete
                  </kbd>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#a0a0a0] text-xs">複数選択</span>
                  <kbd className="px-2 py-1 bg-[#252525] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0] font-mono">
                    Shift+Click
                  </kbd>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#a0a0a0] text-xs">画像を回転（左）</span>
                  <kbd className="px-2 py-1 bg-[#252525] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0] font-mono">
                    R
                  </kbd>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#a0a0a0] text-xs">画像を回転（右）</span>
                  <kbd className="px-2 py-1 bg-[#252525] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0] font-mono">
                    Shift+R
                  </kbd>
                </div>
              </div>
            </div>
          </section>

          {/* よくある質問 */}
          <section className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-4 space-y-3">
            <h3 className="text-base font-semibold text-[#e0e0e0] border-b border-[#3a3a3a] pb-2">
              よくある質問
            </h3>
            <div className="space-y-3 text-sm text-[#a0a0a0]">
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">Q: 解答テンプレートは必須ですか？</h4>
                <p className="ml-4 text-xs">
                  A: 自動採点を使用する場合は必須です。手動で採点する場合は不要です。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">Q: PDFファイルは対応していますか？</h4>
                <p className="ml-4 text-xs">
                  A: はい。PDFファイルをアップロードすると、自動的にページごとに分割されて画像として読み込まれます。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">Q: 部分点は設定できますか？</h4>
                <p className="ml-4 text-xs">
                  A: はい。自動採点結果の各問題で、得点を直接入力して部分点を設定できます。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">Q: レイアウトは他の画像にも使えますか？</h4>
                <p className="ml-4 text-xs">
                  A: はい。「テンプレートとして保存」で保存したレイアウトは、他の画像にも「レイアウトを適用」で適用できます。スキャン時のズレは「オフセット調整」で補正できます。
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-[#e0e0e0] mb-1">Q: データはどこに保存されますか？</h4>
                <p className="ml-4 text-xs">
                  A: ブラウザのIndexedDBに保存されます。ブラウザのデータを削除すると、保存されたデータも削除されます。
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* フッター */}
        <div className="px-6 py-3 border-t border-[#3a3a3a] bg-[#1a1a1a] flex items-center justify-between flex-shrink-0">
          <p className="text-xs text-[#707070]">
            より詳細な情報は <Link href="/help" className="text-[#ff764d] hover:underline" target="_blank">詳細ガイド</Link> をご覧ください
          </p>
          <button
            onClick={() => setIsOpen(false)}
            className="px-4 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}



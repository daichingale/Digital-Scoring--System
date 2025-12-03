'use client';

import Link from 'next/link';

export default function HelpPage() {
  return (
    <div className="min-h-screen bg-[#1a1a1a]">
      {/* 上部ヘッダー - Ableton Live風 */}
      <div className="sticky top-0 z-50 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
            >
              ← トップ
            </Link>
            <h1 className="text-base font-semibold text-[#e0e0e0]">使い方ガイド</h1>
          </div>
        </div>
      </div>

      {/* メインコンテンツ */}
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {/* 基本の使い方 */}
        <section className="bg-[#252525] border border-[#3a3a3a] rounded p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#e0e0e0] border-b border-[#3a3a3a] pb-2">
            基本の使い方
          </h2>
          <div className="space-y-4 text-sm text-[#a0a0a0]">
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-2">1. 解答テンプレートを作成</h3>
              <p className="ml-4">
                「解答テンプレート」ページで、テストの正解を登録します。手動入力、Excel/Word/PDFからの自動生成、Excelテンプレートのダウンロード・編集・アップロードが可能です。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-2">2. 解答用紙をアップロード</h3>
              <p className="ml-4">
                「採点」ページで、学生の解答用紙（画像またはPDF）をアップロードします。PDFの場合は自動的にページごとに分割されます。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-2">3. レイアウトを設定</h3>
              <p className="ml-4">
                レイアウト編集モードで、各問題の解答欄の位置を設定します。「自動検出（ベータ）」ボタンで自動検出も可能です。設定したレイアウトはテンプレートとして保存し、他の画像にも適用できます。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-2">4. 自動採点</h3>
              <p className="ml-4">
                採点モードに切り替え、「OCR実行」ボタンで解答を読み取り、自動採点を実行します。結果は自動的に保存され、手動で修正も可能です。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-2">5. 結果を確認・エクスポート</h3>
              <p className="ml-4">
                「採点結果一覧」ページで、すべての採点結果を確認できます。CSV形式でエクスポートも可能です。
              </p>
            </div>
          </div>
        </section>

        {/* レイアウト編集のコツ */}
        <section className="bg-[#252525] border border-[#3a3a3a] rounded p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#e0e0e0] border-b border-[#3a3a3a] pb-2">
            レイアウト編集のコツ
          </h2>
          <div className="space-y-3 text-sm text-[#a0a0a0]">
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">自動検出を使う</h3>
              <p className="ml-4">
                「自動検出（ベータ）」ボタンで、解答欄の位置を自動検出できます。検出後、必要に応じて手動で調整してください。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">ダブルクリックで枠を作成</h3>
              <p className="ml-4">
                画像の空いている場所をダブルクリックしてからドラッグすると、新しい解答枠を作成できます。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">複数選択とコピー</h3>
              <p className="ml-4">
                ドラッグで複数の枠を選択できます。Ctrl+C（Cmd+C）でコピー、Ctrl+V（Cmd+V）で貼り付けが可能です。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">レイアウトテンプレート</h3>
              <p className="ml-4">
                一度設定したレイアウトは「テンプレートとして保存」で保存し、他の画像に「レイアウトを適用」で再利用できます。スキャン時のズレは「オフセット調整」で補正できます。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">問番号の編集</h3>
              <p className="ml-4">
                枠をダブルクリックすると、問番号を直接編集できます。Enterで確定、Escでキャンセルです。
              </p>
            </div>
          </div>
        </section>

        {/* ショートカットキー */}
        <section className="bg-[#252525] border border-[#3a3a3a] rounded p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#e0e0e0] border-b border-[#3a3a3a] pb-2">
            ショートカットキー
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[#a0a0a0]">前の画像</span>
                <kbd className="px-2 py-1 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0]">
                  ←
                </kbd>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#a0a0a0]">次の画像</span>
                <kbd className="px-2 py-1 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0]">
                  →
                </kbd>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#a0a0a0]">枠をコピー</span>
                <kbd className="px-2 py-1 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0]">
                  Ctrl+C
                </kbd>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#a0a0a0]">枠を貼り付け</span>
                <kbd className="px-2 py-1 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0]">
                  Ctrl+V
                </kbd>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[#a0a0a0]">枠を削除</span>
                <kbd className="px-2 py-1 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0]">
                  Delete
                </kbd>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#a0a0a0]">複数選択</span>
                <kbd className="px-2 py-1 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0]">
                  Shift+Click
                </kbd>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#a0a0a0]">画像を回転（左）</span>
                <kbd className="px-2 py-1 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0]">
                  R
                </kbd>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#a0a0a0]">画像を回転（右）</span>
                <kbd className="px-2 py-1 bg-[#1a1a1a] border border-[#3a3a3a] rounded text-[10px] text-[#e0e0e0]">
                  Shift+R
                </kbd>
              </div>
            </div>
          </div>
        </section>

        {/* よくある質問 */}
        <section className="bg-[#252525] border border-[#3a3a3a] rounded p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#e0e0e0] border-b border-[#3a3a3a] pb-2">
            よくある質問
          </h2>
          <div className="space-y-4 text-sm text-[#a0a0a0]">
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">Q: 解答テンプレートは必須ですか？</h3>
              <p className="ml-4">
                A: 自動採点を使用する場合は必須です。手動で採点する場合は不要です。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">Q: PDFファイルは対応していますか？</h3>
              <p className="ml-4">
                A: はい。PDFファイルをアップロードすると、自動的にページごとに分割されて画像として読み込まれます。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">Q: 部分点は設定できますか？</h3>
              <p className="ml-4">
                A: はい。自動採点結果の各問題で、得点を直接入力して部分点を設定できます。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">Q: レイアウトは他の画像にも使えますか？</h3>
              <p className="ml-4">
                A: はい。「テンプレートとして保存」で保存したレイアウトは、他の画像にも「レイアウトを適用」で適用できます。スキャン時のズレは「オフセット調整」で補正できます。
              </p>
            </div>
            <div>
              <h3 className="text-base font-medium text-[#e0e0e0] mb-1">Q: データはどこに保存されますか？</h3>
              <p className="ml-4">
                A: ブラウザのIndexedDBに保存されます。ブラウザのデータを削除すると、保存されたデータも削除されます。
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}



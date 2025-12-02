import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-sky-50 dark:from-slate-900 dark:via-slate-950 dark:to-sky-950">
      <div className="max-w-6xl mx-auto px-6 py-10 md:py-16 space-y-12">
        {/* ヒーローセクション */}
        <section className="grid gap-10 md:grid-cols-2 items-center">
          <div className="space-y-6">
            <p className="inline-flex items-center rounded-full bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200 px-3 py-1 text-xs font-semibold tracking-wide">
              教員のためのシンプルなデジタル採点
            </p>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold leading-tight">
              紙のテストを、
              <span className="text-sky-600 dark:text-sky-400"> そのまま撮って採点</span>
            </h1>
            <p className="text-sm md:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              画像をアップロードするだけで、OCRが解答を読み取り、自動採点。
              クラス・番号の管理や部分点の修正も、すべてブラウザ上で完結します。
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/scoring"
                className="inline-flex items-center px-5 py-2.5 rounded-lg bg-sky-600 text-white text-sm font-semibold shadow-sm hover:bg-sky-700 transition-colors"
              >
                いますぐ採点を始める
                <span className="ml-2 text-base">→</span>
              </Link>
              <Link
                href="/templates"
                className="inline-flex items-center px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                解答テンプレートを作る
              </Link>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                インストール不要・ブラウザだけでOK
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                生徒名は任意、クラス＋番号で管理
              </div>
            </div>
          </div>

          {/* 右側：イメージカード */}
          <div className="relative">
            <div className="absolute -inset-6 bg-gradient-to-tr from-sky-100/60 via-white to-emerald-100/60 dark:from-sky-900/30 dark:via-slate-900 dark:to-emerald-900/20 rounded-3xl blur-2xl pointer-events-none" />
            <div className="relative rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 shadow-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  採点画面イメージ
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200">
                  自動採点 + 手動調整
                </span>
              </div>
              <div className="p-5 space-y-4">
                <div className="h-36 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                  テスト用紙の画像がここに表示されます
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>得点</span>
                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                      42 / 50 点（84%）
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full w-4/5 bg-gradient-to-r from-sky-500 to-emerald-400" />
                  </div>
                </div>
                <div className="border border-slate-100 dark:border-slate-700 rounded-lg overflow-hidden">
                  <div className="bg-slate-50 dark:bg-slate-800 px-3 py-2 text-[11px] font-semibold text-slate-600 dark:text-slate-200 flex justify-between">
                    <span>問題ごとの採点</span>
                    <span>○ / × と部分点をワンクリックで調整</span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                    {[
                      { label: '大問1 (1)', correct: true, score: '3 / 3' },
                      { label: '大問1 (2)', correct: false, score: '0 / 3' },
                      { label: '大問2 (1)', correct: true, score: '5 / 5' },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="px-3 py-1.5 flex items-center justify-between bg-white/70 dark:bg-slate-900/70"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-700 dark:text-slate-100">
                            {row.label}
                          </span>
                          <span
                            className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${
                              row.correct
                                ? 'bg-emerald-500 text-white'
                                : 'bg-rose-500 text-white'
                            }`}
                          >
                            {row.correct ? '○' : '×'}
                          </span>
                        </div>
                        <span className="text-slate-500 dark:text-slate-300">{row.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3ステップ説明 */}
        <section className="space-y-6">
          <h2 className="text-lg md:text-xl font-semibold text-slate-800 dark:text-slate-100">
            使い方はかんたん、3ステップ
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                title: '1. テンプレートを用意',
                desc: 'Excel / PDF / Word / 画像 から、解答テンプレートを自動生成できます。',
              },
              {
                title: '2. 解答用紙をアップロード',
                desc: 'スキャン画像やスマホ写真をアップロードすると、OCRが自動で読み取ります。',
              },
              {
                title: '3. 自動採点して微調整',
                desc: '自動採点の結果を見ながら、○×や部分点を表でサクサク修正できます。',
              },
            ].map((step, index) => (
              <div
                key={step.title}
                className="relative rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 p-4 shadow-sm"
              >
                <div className="absolute -top-3 -left-3 h-7 w-7 rounded-full bg-sky-600 text-white text-xs font-bold flex items-center justify-center shadow">
                  {index + 1}
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {step.title}
                </h3>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 下部ナビゲーション */}
        <section className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 justify-between items-center text-xs text-slate-500 dark:text-slate-400">
          <div className="flex gap-3">
            <Link
              href="/scoring"
              className="inline-flex items-center px-3 py-1.5 rounded-lg bg-sky-600 text-white font-medium hover:bg-sky-700 transition-colors"
            >
              採点ページへ進む
            </Link>
            <Link
              href="/results"
              className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              採点結果一覧を見る
            </Link>
          </div>
          <div className="flex gap-3">
            <Link href="/templates" className="hover:underline">
              解答テンプレート管理
            </Link>
            <Link href="/settings" className="hover:underline">
              設定
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}


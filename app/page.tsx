'use client';

import Link from 'next/link';
import { FeedbackForm } from '@/app/components/FeedbackForm';
import { ImageUploader } from '@/app/components/ImageUploader';
import { WorkflowHeader } from '@/app/components/WorkflowHeader';
import { useScoringStore } from '@/app/store/scoringStore';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function Home() {
  const router = useRouter();
  const { images } = useScoringStore();
  const templateImage = images.find((img) => img.isTemplate);

  useEffect(() => {
    // 見本画像が設定されている場合、画像選択ページにリダイレクト
    if (templateImage) {
      router.push('/template/select');
    }
  }, [templateImage, router]);

  return (
    <main className="min-h-screen bg-[#1a1a1a]">
      <div className="max-w-7xl mx-auto px-6 py-12 md:py-20 space-y-16">
        {/* ヒーローセクション - Ableton Live風 */}
        <section className="grid gap-12 md:grid-cols-2 items-center">
          <div className="space-y-6">
            <p className="inline-flex items-center rounded-full bg-[#252525] border border-[#3a3a3a] text-[#ff764d] px-3 py-1 text-[10px] font-semibold tracking-wide">
              教員のためのシンプルなデジタル採点
            </p>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight text-[#e0e0e0]">
              紙のテストを、
              <span className="text-[#ff764d]"> そのまま撮って採点</span>
            </h1>
            <p className="text-sm md:text-base text-[#a0a0a0] leading-relaxed">
              画像をアップロードするだけで、OCRが解答を読み取り、自動採点。
              クラス・番号の管理や部分点の修正も、すべてブラウザ上で完結します。
            </p>
            
            {/* 見本画像アップロードセクション */}
            <div className="space-y-4 p-6 bg-[#252525] border border-[#3a3a3a] rounded">
              <div>
                <h2 className="text-sm font-semibold text-[#e0e0e0] mb-2">見本画像をアップロード</h2>
                <p className="text-xs text-[#707070] mb-3">
                  解答付き解答用紙を1枚アップロードしてください
                </p>
                <ImageUploader isTemplate={true} />
              </div>
            </div>
            
            <div className="flex flex-wrap gap-4 text-[10px] text-[#707070]">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4ade80]" />
                インストール不要・ブラウザだけでOK
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4ade80]" />
                生徒名は任意、クラス＋番号で管理
              </div>
            </div>
          </div>

          {/* 右側：イメージカード - Ableton Live風 */}
          <div className="relative">
            <div className="relative rounded border border-[#3a3a3a] bg-[#252525] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#3a3a3a] bg-[#1a1a1a] flex items-center justify-between">
                <span className="text-[10px] font-semibold text-[#a0a0a0]">
                  採点画面イメージ
                </span>
                <span className="text-[9px] px-2 py-0.5 rounded bg-[#2d2d2d] border border-[#3a3a3a] text-[#ff764d]">
                  自動採点 + 手動調整
                </span>
              </div>
              <div className="p-4 space-y-3">
                <div className="h-32 rounded bg-[#1a1a1a] border border-[#3a3a3a] flex items-center justify-center text-[10px] text-[#707070]">
                  テスト用紙の画像がここに表示されます
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-[#a0a0a0]">
                    <span>得点</span>
                    <span className="font-semibold text-[#ff764d]">
                      42 / 50 点（84%）
                    </span>
                  </div>
                  <div className="h-1 rounded-full bg-[#1a1a1a] border border-[#3a3a3a] overflow-hidden">
                    <div className="h-full w-4/5 bg-[#ff764d]" />
                  </div>
                </div>
                <div className="border border-[#3a3a3a] rounded overflow-hidden">
                  <div className="bg-[#1a1a1a] px-3 py-1.5 text-[9px] font-semibold text-[#e0e0e0] border-b border-[#3a3a3a] flex justify-between">
                    <span>問題ごとの採点</span>
                    <span className="text-[#707070]">○ / × と部分点をワンクリックで調整</span>
                  </div>
                  <div className="divide-y divide-[#3a3a3a] text-[9px]">
                    {[
                      { label: '大問1 (1)', correct: true, score: '3 / 3' },
                      { label: '大問1 (2)', correct: false, score: '0 / 3' },
                      { label: '大問2 (1)', correct: true, score: '5 / 5' },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className={`px-3 py-1.5 flex items-center justify-between ${
                          row.correct ? 'bg-[#1a2a1a]' : 'bg-[#2a1a1a]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#e0e0e0]">
                            {row.label}
                          </span>
                          <span
                            className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-bold ${
                              row.correct
                                ? 'bg-[#4ade80] text-white'
                                : 'bg-[#f87171] text-white'
                            }`}
                          >
                            {row.correct ? '○' : '×'}
                          </span>
                        </div>
                        <span className="text-[#707070]">{row.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3ステップ説明 - Ableton Live風 */}
        <section className="space-y-6">
          <h2 className="text-base md:text-lg font-semibold text-[#e0e0e0]">
            使い方はかんたん、3ステップ
          </h2>
          <div className="grid gap-3 md:grid-cols-3">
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
                className="relative rounded border border-[#3a3a3a] bg-[#252525] p-4"
              >
                <div className="absolute -top-2.5 -left-2.5 h-6 w-6 rounded-full bg-[#ff764d] text-white text-[10px] font-bold flex items-center justify-center border border-[#3a3a3a]">
                  {index + 1}
                </div>
                <h3 className="mt-2 text-xs font-semibold text-[#e0e0e0]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-[10px] text-[#a0a0a0] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 下部ナビゲーション - Ableton Live風 */}
        <section className="pt-6 border-t border-[#3a3a3a] flex flex-wrap gap-3 justify-between items-center text-[10px] text-[#707070]">
          <div className="flex gap-2">
            <Link
              href="/scoring"
              className="inline-flex items-center px-3 py-1.5 rounded bg-[#ff764d] text-white font-medium hover:bg-[#ff8c6b] transition-colors"
            >
              採点ページへ進む
            </Link>
            <Link
              href="/results"
              className="inline-flex items-center px-3 py-1.5 rounded border border-[#3a3a3a] bg-[#252525] text-[#e0e0e0] hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
            >
              採点結果一覧を見る
            </Link>
          </div>
          <div className="flex gap-3 items-center">
            <Link href="/templates" className="hover:text-[#e0e0e0] transition-colors">
              解答テンプレート管理
            </Link>
            <Link href="/settings" className="hover:text-[#e0e0e0] transition-colors">
              設定
            </Link>
            <span className="h-3 w-px bg-[#3a3a3a]" />
            <FeedbackForm />
          </div>
        </section>
      </div>
    </main>
  );
}


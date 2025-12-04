'use client';

import Link from 'next/link';
import { ImageUploader } from '@/app/components/ImageUploader';
import { ImageViewer } from '@/app/components/ImageViewer';
import { QuestionLayoutEditor } from '@/app/components/QuestionLayoutEditor';
import { ScoringMetaSidebar } from '@/app/components/ScoringMetaSidebar';
import { ImageList } from '@/app/components/ImageList';
import { BatchOCRProcessor } from '@/app/components/BatchOCRProcessor';
import { ShortcutHelp } from '@/app/components/ShortcutHelp';
import { FeedbackForm } from '@/app/components/FeedbackForm';
import { HelpModal } from '@/app/components/HelpModal';
import { TemplateLayoutApplier } from '@/app/components/TemplateLayoutApplier';
import { WorkflowHeader } from '@/app/components/WorkflowHeader';
import { useScoringStore } from '@/app/store/scoringStore';
import { useShortcuts } from '@/app/hooks/useShortcuts';
import { AuthGuard } from '@/app/components/AuthGuard';
import { ScoringCompletionButton } from '@/app/components/ScoringCompletionButton';
import { ScoringProgressBar } from '@/app/components/ScoringProgressBar';
import { ViewModeIndicator } from '@/app/components/ViewModeIndicator';
import { useState, useRef, useEffect } from 'react';
import { generateMockImages } from '@/app/lib/dev/mockImage';
import { useSearchParams } from 'next/navigation';

function ScoringPageContent() {
  const { images, currentImageId, setCurrentImage, updateImage, removeImage, addImages } = useScoringStore();
  const { currentImage: rawCurrentImage, currentIndex: rawCurrentIndex, totalImages: rawTotalImages } = useShortcuts();
  const [viewMode, setViewMode] = useState<'scoring' | 'layout' | 'cropped'>('layout');
  const [isLayoutFullscreen, setIsLayoutFullscreen] = useState(false);
  const editorSectionRef = useRef<HTMLDivElement>(null);
  const [isLoadingMock, setIsLoadingMock] = useState(false);
  const [selectedPageNumber, setSelectedPageNumber] = useState<number | null>(null);
  
  const templateImages = images.filter((img) => img.isTemplate);
  const templateImage = templateImages[0]; // 最初の見本画像を参照用に使用
  const templatePageCount = templateImages.length;
  
  // 生徒の画像をページ番号でフィルタリング
  const studentImages = images.filter((img) => !img.isTemplate);
  const filteredStudentImages = selectedPageNumber !== null
    ? studentImages.filter((img) => img.pageNumber === selectedPageNumber)
    : studentImages;
  
  // フィルタリングされた画像から現在の画像とインデックスを取得
  const currentImage = filteredStudentImages.find((img) => img.id === currentImageId) || rawCurrentImage;
  const currentIndex = filteredStudentImages.findIndex((img) => img.id === currentImageId);
  const totalImages = filteredStudentImages.length;
  
  // ページ番号ごとの画像数を集計
  const pageCounts = studentImages.reduce((acc, img) => {
    const pageNum = img.pageNumber || 0;
    acc[pageNum] = (acc[pageNum] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);
  
  // 全ページの点数を合計する関数
  const calculateTotalScore = (studentIdentifier: { className?: string; studentNumber?: number }) => {
    if (!studentIdentifier.className || studentIdentifier.studentNumber === undefined) {
      return null;
    }
    
    const studentAllPages = studentImages.filter((img) => 
      img.className === studentIdentifier.className && 
      img.studentNumber === studentIdentifier.studentNumber
    );
    
    const totalScore = studentAllPages.reduce((sum, img) => {
      return sum + (img.score || 0);
    }, 0);
    
    return totalScore;
  };
  
  const isDev = process.env.NODE_ENV === 'development';
  const searchParams = useSearchParams();

  // URLパラメータからimageIdを取得して画像を選択
  useEffect(() => {
    const imageIdFromUrl = searchParams.get('imageId');
    if (imageIdFromUrl) {
      const image = images.find((img) => img.id === imageIdFromUrl);
      if (image && currentImageId !== imageIdFromUrl) {
        setCurrentImage(imageIdFromUrl);
        // テスト設定から来た場合は採点モードに切り替え
        setViewMode('scoring');
        // エディタセクションにスクロール
        setTimeout(() => {
          editorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    }
  }, [searchParams, images, currentImageId, setCurrentImage]);

  // 開発用ダミー画像を読み込む
  const handleLoadMockImages = async () => {
    if (!isDev) return;
    
    setIsLoadingMock(true);
    try {
      const mockImages = await generateMockImages(3);
      await addImages(mockImages);
    } catch (error) {
      console.error('Failed to load mock images:', error);
      alert('ダミー画像の読み込みに失敗しました');
    } finally {
      setIsLoadingMock(false);
    }
  };

  const handleDeleteImage = () => {
    if (!currentImageId) return;
    
    const confirmed = window.confirm(
      'この画像を削除しますか？\nこの操作は取り消せません。'
    );
    
    if (confirmed) {
      removeImage(currentImageId);
    }
  };

  const rotateAll = (delta: number) => {
    images.forEach((img) => {
      const current = img.rotation ?? 0;
      const next = (((current + delta) % 360) + 360) % 360;
      updateImage(img.id, { rotation: next });
    });
  };

  // 画像が追加されたら下の画面にスクロール
  useEffect(() => {
    if (images.length > 0 && editorSectionRef.current) {
      // 少し遅延を入れて、DOMの更新を待つ
      setTimeout(() => {
        editorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [images.length]);

  return (
    <div className="min-h-screen flex flex-col relative bg-[#1a1a1a]">
      <WorkflowHeader />
      {/* 上部ヘッダー - Ableton Live風（常に表示） */}
      <div className="sticky top-[49px] z-40 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-2 md:px-4 py-2.5 flex items-center justify-between gap-2 md:gap-4">
          <div className="flex items-center gap-2 md:gap-4">
                    <Link
                      href="/"
                      className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
                    >
                      ← トップ
                    </Link>
                    <Link
                      href="/settings"
                      className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
                    >
                      設定
                    </Link>
                    <h1 className="text-base font-semibold text-[#e0e0e0]">採点</h1>
                    {currentImage && <ViewModeIndicator mode={viewMode} />}
            <span className="text-xs text-[#707070]">
              {totalImages > 0 ? `${currentIndex + 1} / ${totalImages}` : '画像が未選択です'}
            </span>
          </div>
                  <div className="flex gap-1.5 items-center">
                    <ShortcutHelp />
                    <HelpModal />
                    {viewMode === 'scoring' && totalImages > 0 && (
                      <>
                        <span className="h-4 w-px bg-[#3a3a3a] mx-1" />
                        <Link
                          href="/results"
                          className="px-3 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors flex items-center gap-1 font-semibold"
                        >
                          <span>✓</span>
                          採点完了
                        </Link>
                      </>
                    )}
                    <span className="h-4 w-px bg-[#3a3a3a] mx-1" />
                    <button
                      onClick={() => {
                        if (currentIndex > 0) {
                          setCurrentImage(filteredStudentImages[currentIndex - 1].id);
                        }
                      }}
                      disabled={currentIndex <= 0 || totalImages === 0}
                      className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      前へ
                    </button>
            <button
              onClick={() => {
                if (currentIndex < filteredStudentImages.length - 1) {
                  setCurrentImage(filteredStudentImages[currentIndex + 1].id);
                }
              }}
              disabled={totalImages === 0 || currentIndex >= filteredStudentImages.length - 1}
              className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              次へ
            </button>
            {images.length > 0 && (
              <>
                <span className="h-4 w-px bg-[#3a3a3a] mx-1" />
                <button
                  type="button"
                  onClick={() => rotateAll(-90)}
                  className="px-2 py-1 text-[10px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                >
                  すべて左90°
                </button>
                <button
                  type="button"
                  onClick={() => rotateAll(90)}
                  className="px-2 py-1 text-[10px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                >
                  すべて右90°
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* メインエリア - Gmail風3ペインレイアウト */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* 全体の採点進捗バー */}
        {studentImages.length > 0 && <ScoringProgressBar />}
        {/* 左サイドバー：ナビゲーション */}
        <aside className="w-full md:w-48 border-r border-[#3a3a3a] bg-[#1a1a1a] flex flex-col md:flex-col">
          <div className="p-3 border-b border-[#3a3a3a] bg-[#252525]">
            <h2 className="text-xs font-semibold text-[#e0e0e0] mb-2">ナビゲーション</h2>
          </div>
          <nav className="flex-1 overflow-y-auto p-2 space-y-1">
            <Link
              href="/"
              className="block px-3 py-2 text-[10px] text-[#a0a0a0] hover:text-[#e0e0e0] hover:bg-[#252525] rounded transition-colors"
            >
              ← トップページ
            </Link>
            <Link
              href="/templates"
              className="block px-3 py-2 text-[10px] text-[#a0a0a0] hover:text-[#e0e0e0] hover:bg-[#252525] rounded transition-colors"
            >
              解答テンプレート
            </Link>
            <Link
              href="/results"
              className="block px-3 py-2 text-[10px] text-[#a0a0a0] hover:text-[#e0e0e0] hover:bg-[#252525] rounded transition-colors"
            >
              採点結果一覧
            </Link>
          </nav>
          <div className="p-3 border-t border-[#3a3a3a] bg-[#252525] space-y-3">
            {!templateImage ? (
              <div className="p-3 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
                <p className="text-xs font-semibold text-[#e0e0e0] mb-2">見本画像が設定されていません</p>
                <p className="text-[10px] text-[#707070] mb-3">
                  ホームページから見本画像をアップロードしてください
                </p>
                <Link
                  href="/"
                  className="inline-block px-3 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
                >
                  ホームページへ
                </Link>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="text-xs font-semibold text-[#e0e0e0] mb-2">生徒の解答用紙をアップロード</h2>
                  {studentImages.length > 0 && (
                    <Link
                      href="/position-adjust"
                      className="block w-full mt-2 px-3 py-2 text-xs bg-[#4ade80] text-white rounded hover:bg-[#5ee87f] transition-colors text-center"
                    >
                      ✓ 位置合わせへ進む
                    </Link>
                  )}
                  {templatePageCount > 1 && (
                    <p className="text-[9px] text-[#707070] mb-2">
                      見本画像は{templatePageCount}ページです。ページごとにアップロードしてください。
                    </p>
                  )}
                  <p className="text-[9px] text-[#707070] mb-2">
                    複数枚アップロード可能
                  </p>
                  <ImageUploader isTemplate={false} />
                </div>
                {templatePageCount > 1 && (
                  <div className="p-2 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
                    <h3 className="text-[10px] font-semibold text-[#e0e0e0] mb-2">ページフィルタ</h3>
                    <div className="flex flex-wrap gap-1">
                      <button
                        onClick={() => setSelectedPageNumber(null)}
                        className={`px-2 py-1 text-[9px] rounded transition-colors ${
                          selectedPageNumber === null
                            ? 'bg-[#ff764d] text-white'
                            : 'bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#2d2d2d]'
                        }`}
                      >
                        すべて ({studentImages.length})
                      </button>
                      {Array.from({ length: templatePageCount }, (_, i) => i + 1).map((pageNum) => (
                        <button
                          key={pageNum}
                          onClick={() => setSelectedPageNumber(pageNum)}
                          className={`px-2 py-1 text-[9px] rounded transition-colors ${
                            selectedPageNumber === pageNum
                              ? 'bg-[#ff764d] text-white'
                              : 'bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#2d2d2d]'
                          }`}
                        >
                          {pageNum}ページ ({pageCounts[pageNum] || 0})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="p-2 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
                  <p className="text-[10px] font-semibold text-[#e0e0e0] mb-1">見本画像が設定されています</p>
                  <p className="text-[9px] text-[#707070] mb-2">
                    見本: {templateImage.testName || templateImage.file.name}
                  </p>
                  <Link
                    href="/template"
                    className="inline-block px-2 py-1 text-[9px] bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
                  >
                    見本の枠を編集
                  </Link>
                </div>
                <div>
                  <h2 className="text-xs font-semibold text-[#e0e0e0] mb-2">見本の枠を適用</h2>
                  <TemplateLayoutApplier />
                </div>
                {templateImage && (
                  <div>
                    <h2 className="text-xs font-semibold text-[#e0e0e0] mb-2">テスト設定</h2>
                    <Link
                      href={`/scoring/setup?imageId=${templateImage.id}`}
                      className="block w-full px-3 py-2 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors text-center"
                    >
                      ⚙️ 配点・テスト種類を設定
                    </Link>
                    <p className="text-[9px] text-[#707070] mt-1">
                      後からでも設定可能
                    </p>
                  </div>
                )}
                {templatePageCount > 1 && studentImages.length > 0 && (
                  <div className="p-2 bg-[#1a1a1a] border border-[#3a3a3a] rounded">
                    <h3 className="text-[10px] font-semibold text-[#e0e0e0] mb-2">合計点数</h3>
                    <button
                      onClick={() => {
                        // クラス・番号ごとにグループ化して合計点数を計算
                        const studentGroups = studentImages.reduce((acc, img) => {
                          if (!img.className || img.studentNumber === undefined) return acc;
                          const key = `${img.className}-${img.studentNumber}`;
                          if (!acc[key]) {
                            acc[key] = {
                              className: img.className,
                              studentNumber: img.studentNumber,
                              studentName: img.studentName,
                              images: [],
                            };
                          }
                          acc[key].images.push(img);
                          return acc;
                        }, {} as Record<string, { className: string; studentNumber: number; studentName?: string; images: typeof studentImages }>);
                        
                        let message = '【全ページの合計点数】\n\n';
                        Object.values(studentGroups).forEach((group) => {
                          const totalScore = group.images.reduce((sum, img) => sum + (img.score || 0), 0);
                          const allPagesScored = group.images.length === templatePageCount;
                          message += `${group.className} ${group.studentNumber}${group.studentName ? ` (${group.studentName})` : ''}: ${totalScore}点`;
                          if (!allPagesScored) {
                            message += ` ⚠️ (${group.images.length}/${templatePageCount}ページのみ採点済み)`;
                          }
                          message += '\n';
                        });
                        alert(message);
                      }}
                      className="w-full px-3 py-2 text-xs bg-[#4ade80] text-white rounded hover:bg-[#5aee90] transition-colors"
                    >
                      合計点数を確認
                    </button>
                    <p className="text-[9px] text-[#707070] mt-2">
                      各生徒の全ページの点数を合計して表示します
                    </p>
                  </div>
                )}
              </>
            )}
            {isDev && (
              <div>
                <h2 className="text-xs font-semibold text-[#e0e0e0] mb-2">開発用</h2>
                <button
                  onClick={handleLoadMockImages}
                  disabled={isLoadingMock}
                  className="w-full px-3 py-2 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-[#ff764d]"
                >
                  {isLoadingMock ? '読み込み中...' : '📝 ダミー画像を読み込む'}
                </button>
                <p className="text-[9px] text-[#707070] mt-1">
                  開発用のダミー画像を自動生成します
                </p>
              </div>
            )}
            {images.length > 0 && (
              <div>
                <h2 className="text-xs font-semibold text-[#e0e0e0] mb-2">一括OCR処理</h2>
                <BatchOCRProcessor images={images} />
              </div>
            )}
          </div>
        </aside>

        {/* 中央列：アップロード済み解答一覧 */}
        <section className="hidden md:block w-64 border-r border-[#3a3a3a] flex-shrink-0">
          <ImageList 
            onSelectImage={setCurrentImage} 
            currentImageId={currentImageId}
            filterByPageNumber={selectedPageNumber}
          />
        </section>

        {/* 右列：選択した解答の採点・レイアウトエディタ */}
        <section ref={editorSectionRef} className="flex-1 bg-[#1a1a1a] flex flex-col overflow-hidden">
          {totalImages === 0 || !currentImage ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-2">
                <p className="text-sm text-[#707070]">画像を選択してください</p>
                <p className="text-[10px] text-[#707070]">左のナビゲーションから画像をアップロードできます</p>
              </div>
            </div>
          ) : (
            <>
              {/* ツールバー */}
              <div className="px-4 py-2 border-b border-[#3a3a3a] bg-[#252525] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-xs text-[#e0e0e0]">
                    {currentImage.testName || '無題のテスト'} - {currentImage.className || 'クラス未設定'} {currentImage.studentNumber || ''}
                  </div>
                  {currentImage.score !== undefined && (
                    <span className="text-xs font-semibold text-[#ff764d]">
                      {currentImage.score}点
                    </span>
                  )}
                </div>
                <div className="flex gap-1 items-center">
                  {viewMode === 'scoring' && (
                    <Link
                      href="/results"
                      className="px-3 py-1.5 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors flex items-center gap-1"
                    >
                      <span>✓</span>
                      採点完了
                    </Link>
                  )}
                  <span className="h-4 w-px bg-[#3a3a3a] mx-1" />
                  {templateImage && !currentImage.isTemplate && (
                    <button
                      onClick={() => setViewMode('cropped')}
                      className={`px-2.5 py-1 rounded text-[10px] transition-all ${
                        viewMode === 'cropped'
                          ? 'bg-[#ff764d] border border-[#ff764d] text-white'
                          : 'bg-[#1a1a1a] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#2d2d2d] hover:border-[#ff764d]'
                      }`}
                    >
                      切り出し採点
                    </button>
                  )}
                  <button
                    onClick={() => setViewMode('scoring')}
                    className={`px-2.5 py-1 rounded text-[10px] transition-all ${
                      viewMode === 'scoring'
                        ? 'bg-[#ff764d] border border-[#ff764d] text-white'
                        : 'bg-[#1a1a1a] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#2d2d2d] hover:border-[#ff764d]'
                    }`}
                  >
                    採点モード
                  </button>
                  <button
                    onClick={() => setViewMode('layout')}
                    className={`px-2.5 py-1 rounded text-[10px] transition-all ${
                      viewMode === 'layout'
                        ? 'bg-[#ff764d] border border-[#ff764d] text-white'
                        : 'bg-[#1a1a1a] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#2d2d2d] hover:border-[#ff764d]'
                    }`}
                  >
                    レイアウト編集
                  </button>
                  {viewMode === 'layout' && (
                    <button
                      onClick={() => setIsLayoutFullscreen(true)}
                      className="px-2.5 py-1 rounded text-[10px] bg-[#1a1a1a] border border-[#3a3a3a] text-[#e0e0e0] hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                      title="全画面で編集"
                    >
                      ⛶ 全画面
                    </button>
                  )}
                </div>
              </div>

              {/* コンテンツエリア */}
              <div className="flex-1 overflow-hidden">
                {viewMode === 'cropped' && templateImage ? (
                  <CroppedScoringView
                    templateImageId={templateImage.id}
                    studentImageId={currentImage.id}
                  />
                ) : viewMode === 'scoring' ? (
                  <div className="h-full flex flex-col">
                    <div className="flex-1 overflow-hidden">
                      <ImageViewer 
                        image={currentImage} 
                        onAllQuestionsScored={() => {
                          // 全ての問題が採点済みになったら、次の画像に移動
                          if (currentIndex < filteredStudentImages.length - 1) {
                            setTimeout(() => {
                              setCurrentImage(filteredStudentImages[currentIndex + 1].id);
                            }, 500);
                          }
                        }}
                      />
                    </div>
                    <ScoringCompletionButton
                      currentImageId={currentImage.id}
                      onNextQuestion={() => {
                        if (currentIndex < filteredStudentImages.length - 1) {
                          setCurrentImage(filteredStudentImages[currentIndex + 1].id);
                        }
                      }}
                    />
                  </div>
                ) : (
                  <div className="h-full overflow-auto p-4">
                    <QuestionLayoutEditor 
                      image={currentImage} 
                      readOnly={
                        viewMode !== 'layout' || 
                        (templateImage && !currentImage.isTemplate) // 見本が設定されている場合、生徒画像では編集不可
                      } 
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* スライド式メタ情報サイドバー */}
      <ScoringMetaSidebar />

      {/* レイアウト編集全画面モーダル */}
      {isLayoutFullscreen && currentImage && (
        <div className="fixed inset-0 z-[100] bg-[#1a1a1a] flex flex-col">
          {/* ヘッダー */}
          <div className="flex-shrink-0 border-b border-[#3a3a3a] bg-[#252525] px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsLayoutFullscreen(false)}
                className="px-3 py-1.5 text-xs bg-[#2d2d2d] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#444444] hover:border-[#ff764d] transition-colors"
              >
                ← 戻る
              </button>
              <h2 className="text-sm font-semibold text-[#e0e0e0]">
                レイアウト編集 - {currentImage.testName || '無題のテスト'} - {currentImage.className || 'クラス未設定'} {currentImage.studentNumber || ''}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#707070]">
                {totalImages > 0 ? `${currentIndex + 1} / ${totalImages}` : ''}
              </span>
              {currentIndex > 0 && (
                <button
                  onClick={() => {
                    if (currentIndex > 0) {
                      setCurrentImage(images[currentIndex - 1].id);
                    }
                  }}
                  className="px-2 py-1 text-[10px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                >
                  前へ
                </button>
              )}
              {currentIndex < images.length - 1 && (
                <button
                  onClick={() => {
                    if (currentIndex < images.length - 1) {
                      setCurrentImage(images[currentIndex + 1].id);
                    }
                  }}
                  className="px-2 py-1 text-[10px] bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-all"
                >
                  次へ
                </button>
              )}
            </div>
          </div>

          {/* コンテンツエリア */}
          <div className="flex-1 overflow-auto p-4 min-h-0">
            <QuestionLayoutEditor image={currentImage} readOnly={false} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function ScoringPage() {
  return (
    <AuthGuard>
      <ScoringPageContent />
    </AuthGuard>
  );
}


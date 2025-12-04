'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useScoringStore } from '@/app/store/scoringStore';
import { WorkflowHeader } from '@/app/components/WorkflowHeader';
import { AuthGuard } from '@/app/components/AuthGuard';
import Link from 'next/link';

interface QuestionScore {
  questionNumber: number;
  majorNumber?: number;
  score: 'correct' | 'incorrect' | 'pending' | null; // ○, ✕, 保留
}

function CroppedScoringPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { images, updateImage } = useScoringStore();
  
  const templateImages = images.filter((img) => img.isTemplate);
  const studentImages = images.filter((img) => !img.isTemplate);
  const templateImage = templateImages[0];
  
  // URLパラメータから画像IDを取得、または最初の生徒画像を取得
  const imageIdFromUrl = searchParams.get('imageId');
  const currentStudentImage = imageIdFromUrl
    ? studentImages.find((img) => img.id === imageIdFromUrl)
    : studentImages[0];

  const [activeImageId, setActiveImageId] = useState<string | null>(
    imageIdFromUrl || studentImages[0]?.id || null
  );
  
  // 採点モード: 'by-student' (生徒毎) または 'by-question' (問題毎)
  const [scoringMode, setScoringMode] = useState<'by-student' | 'by-question'>('by-question');
  
  // 表示モード: 'horizontal' (横スクロール), 'grid' (グリッド), 'large' (拡大表示)
  const [displayMode, setDisplayMode] = useState<'horizontal' | 'grid' | 'large'>('grid');
  
  // 横スクロールモード: 'fixed' (固定モード：現在の生徒/問題を左端に), 'standard' (標準モード：普通の横スクロール)
  const [horizontalScrollMode, setHorizontalScrollMode] = useState<'fixed' | 'standard'>('fixed');
  
  // マウス採点モード: 'correct' (○), 'incorrect' (✕), 'pending' (保留) - 常に1つが選択されている
  const [mouseScoringMode, setMouseScoringMode] = useState<'correct' | 'incorrect' | 'pending'>('correct');
  
  // 現在の問題番号（問1から開始）
  const [currentQuestionNumber, setCurrentQuestionNumber] = useState<number>(1);
  
  // 問題変更時の確認用（未採点の問題がある場合に警告）
  const [pendingQuestionChange, setPendingQuestionChange] = useState<number | null>(null);
  
  // 問題毎モードでの現在の生徒インデックス
  const [currentStudentIndex, setCurrentStudentIndex] = useState<number>(0);
  
  // 横スクロール用のref
  const horizontalScrollRef = useRef<HTMLDivElement>(null);
  
  // 各問題の採点結果を保存（生徒ID-問題キー -> スコア）
  const [allQuestionScores, setAllQuestionScores] = useState<Map<string, QuestionScore>>(new Map());

  // 現在の生徒画像を取得
  const currentStudent = studentImages.find((img) => img.id === activeImageId);

  // 見本画像の枠を取得（問番号でソート）
  const sortedBoxes = templateImage?.questionBoxes
    ? [...templateImage.questionBoxes].sort((a, b) => {
        if (a.majorNumber !== undefined && b.majorNumber !== undefined) {
          if (a.majorNumber !== b.majorNumber) {
            return a.majorNumber - b.majorNumber;
          }
        }
        return a.questionNumber - b.questionNumber;
      })
    : [];

  // 現在の問題の枠を取得
  const currentBox = sortedBoxes.find((box) => box.questionNumber === currentQuestionNumber);

  // 全生徒の採点結果を読み込む
  useEffect(() => {
    const scores = new Map<string, QuestionScore>();
    studentImages.forEach((student) => {
      if (student.scoringDetails) {
        const details = student.scoringDetails as any;
        if (details.questionScores) {
          Object.entries(details.questionScores).forEach(([key, value]) => {
            const scoreKey = `${student.id}-${key}`;
            scores.set(scoreKey, value as QuestionScore);
          });
        }
      }
    });
    setAllQuestionScores(scores);
  }, [studentImages]);

  // 全生徒の採点結果を読み込む（統一形式：studentId-questionKey）
  useEffect(() => {
    const scores = new Map<string, QuestionScore>();
    studentImages.forEach((student) => {
      if (student.scoringDetails) {
        const details = student.scoringDetails as any;
        if (details.questionScores) {
          Object.entries(details.questionScores).forEach(([key, value]) => {
            // キーが既にstudentId-questionKey形式か、questionKeyのみかをチェック
            const scoreKey = key.includes('-') && key.startsWith(`${student.id}-`)
              ? key
              : `${student.id}-${key}`;
            scores.set(scoreKey, value as QuestionScore);
          });
        }
      }
    });
    setAllQuestionScores(scores);
  }, [studentImages]);

  // 画像の切り出し（見本）
  const [templateCropUrl, setTemplateCropUrl] = useState<string | null>(null);
  
  // 問題毎モード用：全生徒の切り出し画像URL
  const [studentCropUrls, setStudentCropUrls] = useState<Map<string, string>>(new Map());
  
  // 生徒毎モード用：現在の生徒の全問題の切り出し画像URL（問題キー -> URL）
  const [studentQuestionCropUrls, setStudentQuestionCropUrls] = useState<Map<string, string>>(new Map());
  
  // 生徒毎モード用：現在の生徒の切り出し画像URL（後方互換性のため保持）
  const [studentCropUrl, setStudentCropUrl] = useState<string | null>(null);

  // 見本画像の切り出し
  useEffect(() => {
    if (!templateImage || !currentBox) {
      setTemplateCropUrl(null);
      return;
    }

    const cropTemplate = async () => {
      try {
        const templateImg = document.createElement('img');
        templateImg.crossOrigin = 'anonymous';
        templateImg.src = templateImage.url;

        await new Promise((resolve) => { templateImg.onload = resolve; });

        const templateCanvas = document.createElement('canvas');
        templateCanvas.width = currentBox.widthNorm * templateImg.naturalWidth;
        templateCanvas.height = currentBox.heightNorm * templateImg.naturalHeight;
        const templateCtx = templateCanvas.getContext('2d');
        if (templateCtx) {
          templateCtx.drawImage(
            templateImg,
            currentBox.xNorm * templateImg.naturalWidth,
            currentBox.yNorm * templateImg.naturalHeight,
            currentBox.widthNorm * templateImg.naturalWidth,
            currentBox.heightNorm * templateImg.naturalHeight,
            0,
            0,
            templateCanvas.width,
            templateCanvas.height
          );
          setTemplateCropUrl(templateCanvas.toDataURL('image/png'));
        }
      } catch (error) {
        console.error('Failed to crop template image:', error);
      }
    };

    cropTemplate();
  }, [templateImage, currentBox]);

  // 生徒画像の切り出し（問題毎モード）
  useEffect(() => {
    if (scoringMode !== 'by-question' || !templateImage || !currentBox || studentImages.length === 0) {
      setStudentCropUrls(new Map());
      return;
    }

    const cropAllStudents = async () => {
      try {
        const urls = new Map<string, string>();
        
        await Promise.all(
          studentImages.map(async (student) => {
            try {
              const studentImg = document.createElement('img');
              studentImg.crossOrigin = 'anonymous';
              studentImg.src = student.url;

              await new Promise((resolve) => { studentImg.onload = resolve; });

              const offset = student.layoutOffset || { x: 0, y: 0 };
              const studentX = (currentBox.xNorm * studentImg.naturalWidth) + (offset.x || 0);
              const studentY = (currentBox.yNorm * studentImg.naturalHeight) + (offset.y || 0);
              const studentWidth = currentBox.widthNorm * studentImg.naturalWidth;
              const studentHeight = currentBox.heightNorm * studentImg.naturalHeight;

              const studentCanvas = document.createElement('canvas');
              studentCanvas.width = studentWidth;
              studentCanvas.height = studentHeight;
              const studentCtx = studentCanvas.getContext('2d');
              if (studentCtx) {
                studentCtx.drawImage(
                  studentImg,
                  studentX,
                  studentY,
                  studentWidth,
                  studentHeight,
                  0,
                  0,
                  studentCanvas.width,
                  studentCanvas.height
                );
                urls.set(student.id, studentCanvas.toDataURL('image/png'));
              }
            } catch (error) {
              console.error(`Failed to crop image for student ${student.id}:`, error);
            }
          })
        );

        setStudentCropUrls(urls);
      } catch (error) {
        console.error('Failed to crop student images:', error);
      }
    };

    cropAllStudents();
  }, [scoringMode, templateImage, currentBox, studentImages]);

  // 生徒画像の切り出し（生徒毎モード：全問題）
  useEffect(() => {
    if (scoringMode !== 'by-student' || !templateImage || !currentStudent || sortedBoxes.length === 0) {
      setStudentQuestionCropUrls(new Map());
      setStudentCropUrl(null);
      return;
    }

    const cropAllQuestions = async () => {
      try {
        const studentImg = document.createElement('img');
        studentImg.crossOrigin = 'anonymous';
        studentImg.src = currentStudent.url;

        await new Promise((resolve) => { studentImg.onload = resolve; });

        const offset = currentStudent.layoutOffset || { x: 0, y: 0 };
        const urls = new Map<string, string>();

        await Promise.all(
          sortedBoxes.map(async (box) => {
            try {
              const questionKey = `${box.majorNumber || ''}-${box.questionNumber}`;
              const studentX = (box.xNorm * studentImg.naturalWidth) + (offset.x || 0);
              const studentY = (box.yNorm * studentImg.naturalHeight) + (offset.y || 0);
              const studentWidth = box.widthNorm * studentImg.naturalWidth;
              const studentHeight = box.heightNorm * studentImg.naturalHeight;

              const studentCanvas = document.createElement('canvas');
              studentCanvas.width = studentWidth;
              studentCanvas.height = studentHeight;
              const studentCtx = studentCanvas.getContext('2d');
              if (studentCtx) {
                studentCtx.drawImage(
                  studentImg,
                  studentX,
                  studentY,
                  studentWidth,
                  studentHeight,
                  0,
                  0,
                  studentCanvas.width,
                  studentCanvas.height
                );
                urls.set(questionKey, studentCanvas.toDataURL('image/png'));
              }
            } catch (error) {
              console.error(`Failed to crop question ${box.questionNumber}:`, error);
            }
          })
        );

        setStudentQuestionCropUrls(urls);
        // 現在の問題の切り出し画像も設定（後方互換性）
        const currentQuestionKey = currentBox ? `${currentBox.majorNumber || ''}-${currentBox.questionNumber}` : '';
        setStudentCropUrl(urls.get(currentQuestionKey) || null);
      } catch (error) {
        console.error('Failed to crop student images:', error);
      }
    };

    cropAllQuestions();
  }, [scoringMode, templateImage, currentStudent, sortedBoxes, currentBox]);

  // ショートカットキーの処理
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 入力フィールドにフォーカスがある場合は無視
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (!currentBox) return;

      const questionKey = `${currentBox.majorNumber || ''}-${currentBox.questionNumber}`;
      let newScore: 'correct' | 'incorrect' | 'pending' | null = null;

      if (scoringMode === 'by-question') {
        // 問題毎モード
        const currentStudent = studentImages[currentStudentIndex];
        if (!currentStudent) return;

        switch (e.key.toLowerCase()) {
          case 'z':
            e.preventDefault();
            newScore = 'correct';
            break;
          case 'x':
            e.preventDefault();
            newScore = 'incorrect';
            break;
          case ' ':
            e.preventDefault();
            newScore = 'pending';
            break;
          case 'tab':
            e.preventDefault();
            // 次の生徒へ（Shift+Tabで前の生徒へ）
            if (e.shiftKey) {
              if (currentStudentIndex > 0) {
                setCurrentStudentIndex(currentStudentIndex - 1);
              }
            } else {
              if (currentStudentIndex < studentImages.length - 1) {
                setCurrentStudentIndex(currentStudentIndex + 1);
              }
            }
            return;
          case 'arrowright':
          case 'arrowdown':
            e.preventDefault();
            // 次の生徒へ
            if (currentStudentIndex < studentImages.length - 1) {
              setCurrentStudentIndex(currentStudentIndex + 1);
            }
            return;
          case 'arrowleft':
          case 'arrowup':
            e.preventDefault();
            // 前の生徒へ
            if (currentStudentIndex > 0) {
              setCurrentStudentIndex(currentStudentIndex - 1);
            }
            return;
          case 'pagedown':
            e.preventDefault();
            // 次の問題へ
            if (currentQuestionNumber < sortedBoxes.length) {
              setCurrentQuestionNumber(currentQuestionNumber + 1);
              setCurrentStudentIndex(0); // 問題が変わったら最初の生徒に戻る
            }
            return;
          case 'pageup':
            e.preventDefault();
            // 前の問題へ
            if (currentQuestionNumber > 1) {
              setCurrentQuestionNumber(currentQuestionNumber - 1);
              setCurrentStudentIndex(0); // 問題が変わったら最初の生徒に戻る
            }
            return;
          default:
            return;
        }

        if (newScore !== null) {
          const scoreKey = `${currentStudent.id}-${questionKey}`;
          const newScores = new Map(allQuestionScores);
          newScores.set(scoreKey, {
            questionNumber: currentBox.questionNumber,
            majorNumber: currentBox.majorNumber,
            score: newScore,
          });
          setAllQuestionScores(newScores);

          // ストアに保存
          const existingDetails = (currentStudent.scoringDetails as any) || {};
          const studentQuestionScores = { ...(existingDetails.questionScores || {}) };
          studentQuestionScores[questionKey] = {
            questionNumber: currentBox.questionNumber,
            majorNumber: currentBox.majorNumber,
            score: newScore,
          };
          updateImage(currentStudent.id, {
            scoringDetails: {
              ...existingDetails,
              questionScores: studentQuestionScores,
            },
          });

          // 自動的に次の生徒へ（保留の場合は進まない）
          if (newScore !== 'pending' && currentStudentIndex < studentImages.length - 1) {
            setTimeout(() => {
              setCurrentStudentIndex(currentStudentIndex + 1);
            }, 100);
          }
        }
      } else {
        // 生徒毎モード
        if (!currentStudent) return;

        switch (e.key.toLowerCase()) {
          case 'z':
            e.preventDefault();
            newScore = 'correct';
            break;
          case 'x':
            e.preventDefault();
            newScore = 'incorrect';
            break;
          case ' ':
            e.preventDefault();
            newScore = 'pending';
            break;
          case 'arrowright':
          case 'arrowdown':
            e.preventDefault();
            // 次の問題へ
            if (currentQuestionNumber < sortedBoxes.length) {
              const nextQuestion = currentQuestionNumber + 1;
              // 現在の問題が未採点かチェック（統一形式）
              const currentScore = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${currentQuestionKey}`) : null;
              if (!currentScore || currentScore.score === 'pending') {
                setPendingQuestionChange(nextQuestion);
              } else {
                setCurrentQuestionNumber(nextQuestion);
              }
            }
            return;
          case 'arrowleft':
          case 'arrowup':
            e.preventDefault();
            // 前の問題へ
            if (currentQuestionNumber > 1) {
              const prevQuestion = currentQuestionNumber - 1;
              // 現在の問題が未採点かチェック（統一形式）
              const currentScore = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${currentQuestionKey}`) : null;
              if (!currentScore || currentScore.score === 'pending') {
                setPendingQuestionChange(prevQuestion);
              } else {
                setCurrentQuestionNumber(prevQuestion);
              }
            }
            return;
          case 'pagedown':
            e.preventDefault();
            // 次の問題へ
            if (currentQuestionNumber < sortedBoxes.length) {
              const nextQuestion = currentQuestionNumber + 1;
              // 現在の問題が未採点かチェック（統一形式）
              const currentScore = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${currentQuestionKey}`) : null;
              if (!currentScore || currentScore.score === 'pending') {
                setPendingQuestionChange(nextQuestion);
              } else {
                setCurrentQuestionNumber(nextQuestion);
              }
            }
            return;
          case 'pageup':
            e.preventDefault();
            // 前の問題へ
            if (currentQuestionNumber > 1) {
              const prevQuestion = currentQuestionNumber - 1;
              // 現在の問題が未採点かチェック（統一形式）
              const currentScore = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${currentQuestionKey}`) : null;
              if (!currentScore || currentScore.score === 'pending') {
                setPendingQuestionChange(prevQuestion);
              } else {
                setCurrentQuestionNumber(prevQuestion);
              }
            }
            return;
          default:
            return;
        }

        if (newScore !== null) {
          // 統一形式：studentId-questionKey
          const scoreKey = `${currentStudent.id}-${questionKey}`;
          const newScores = new Map(allQuestionScores);
          newScores.set(scoreKey, {
            questionNumber: currentBox.questionNumber,
            majorNumber: currentBox.majorNumber,
            score: newScore,
          });
          setAllQuestionScores(newScores);

          // ストアに保存（questionKeyのみで保存、読み込み時にstudentIdを付与）
          const existingDetails = (currentStudent.scoringDetails as any) || {};
          const studentQuestionScores = { ...(existingDetails.questionScores || {}) };
          studentQuestionScores[questionKey] = {
            questionNumber: currentBox.questionNumber,
            majorNumber: currentBox.majorNumber,
            score: newScore,
          };
          updateImage(currentStudent.id, {
            scoringDetails: {
              ...existingDetails,
              questionScores: studentQuestionScores,
            },
          });

          // 自動的に次の問題へ（保留の場合は進まない）
          if (newScore !== 'pending' && currentQuestionNumber < sortedBoxes.length) {
            setTimeout(() => {
              setCurrentQuestionNumber(currentQuestionNumber + 1);
            }, 100);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    scoringMode,
    currentBox,
    currentStudent,
    currentQuestionNumber,
    currentStudentIndex,
    allQuestionScores,
    sortedBoxes.length,
    studentImages,
    updateImage,
  ]);

  // 現在の画像のインデックス
  const currentIndex = studentImages.findIndex((img) => img.id === activeImageId);

  // 前の画像に移動（生徒毎モード用）
  const goToPrevious = () => {
    if (currentIndex > 0) {
      const prevImage = studentImages[currentIndex - 1];
      setActiveImageId(prevImage.id);
      setCurrentQuestionNumber(1);
    }
  };

  // 次の画像に移動（生徒毎モード用）
  const goToNext = () => {
    if (currentIndex < studentImages.length - 1) {
      const nextImage = studentImages[currentIndex + 1];
      setActiveImageId(nextImage.id);
      setCurrentQuestionNumber(1);
    }
  };

  // 採点済みの問題数を計算（問題毎モード用）
  const getScoredCountForQuestion = (questionNumber: number) => {
    const questionKey = sortedBoxes.find(b => b.questionNumber === questionNumber);
    if (!questionKey) return 0;
    const key = `${questionKey.majorNumber || ''}-${questionKey.questionNumber}`;
    return studentImages.filter(student => {
      const scoreKey = `${student.id}-${key}`;
      const score = allQuestionScores.get(scoreKey);
      return score && (score.score === 'correct' || score.score === 'incorrect');
    }).length;
  };

  // 正答率を計算（問題毎モード用）
  const getCorrectRateForQuestion = (questionNumber: number) => {
    const questionKey = sortedBoxes.find(b => b.questionNumber === questionNumber);
    if (!questionKey) return 0;
    const key = `${questionKey.majorNumber || ''}-${questionKey.questionNumber}`;
    const scores = studentImages.map(student => {
      const scoreKey = `${student.id}-${key}`;
      return allQuestionScores.get(scoreKey);
    }).filter(score => score && (score.score === 'correct' || score.score === 'incorrect'));
    
    if (scores.length === 0) return 0;
    const correctCount = scores.filter(score => score?.score === 'correct').length;
    return Math.round((correctCount / scores.length) * 100);
  };

  // 採点済みの問題数を計算（生徒毎モード用）
  const getScoredCountForStudent = (studentId: string) => {
    return Array.from(allQuestionScores.entries())
      .filter(([key, score]) => key.startsWith(`${studentId}-`) && (score.score === 'correct' || score.score === 'incorrect'))
      .length;
  };

  // 正答率を計算（生徒毎モード用）
  const getCorrectRateForStudent = (studentId: string) => {
    const scores = Array.from(allQuestionScores.entries())
      .filter(([key, score]) => key.startsWith(`${studentId}-`) && (score.score === 'correct' || score.score === 'incorrect'))
      .map(([_, score]) => score);
    
    if (scores.length === 0) return 0;
    const correctCount = scores.filter(score => score.score === 'correct').length;
    return Math.round((correctCount / scores.length) * 100);
  };

  // 横スクロール表示で現在の生徒/問題を表示（固定モードは左端、標準モードは自動スクロール）
  useEffect(() => {
    if (!horizontalScrollRef.current || displayMode !== 'horizontal') return;
    
    // 少し遅延させてDOMの更新を待つ
    const timeoutId = setTimeout(() => {
      if (!horizontalScrollRef.current) return;
      
      if (horizontalScrollMode === 'fixed') {
        // 固定モード：スクロール位置を左端（0）に設定
        horizontalScrollRef.current.scrollLeft = 0;
      } else {
        // 標準モード：現在の要素が表示されるようにスクロール
        const container = horizontalScrollRef.current;
        const scrollContainer = container.querySelector('.flex.gap-4');
        if (!scrollContainer) return;
        
        // 現在の要素を探す
        let targetElement: HTMLElement | null = null;
        
        if (scoringMode === 'by-question') {
          // 問題毎モード：現在の生徒の要素を探す
          targetElement = scrollContainer.querySelector(`[data-student-index="${currentStudentIndex}"]`) as HTMLElement;
        } else {
          // 生徒毎モード：現在の問題の要素を探す
          targetElement = scrollContainer.querySelector(`[data-question-number="${currentQuestionNumber}"]`) as HTMLElement;
        }
        
        if (targetElement) {
          // 要素が表示されるようにスクロール
          const containerRect = container.getBoundingClientRect();
          const elementRect = targetElement.getBoundingClientRect();
          const scrollLeft = container.scrollLeft;
          
          // 要素が左側にはみ出している場合
          if (elementRect.left < containerRect.left) {
            container.scrollLeft = scrollLeft + (elementRect.left - containerRect.left) - 20; // 20pxの余白
          }
          // 要素が右側にはみ出している場合
          else if (elementRect.right > containerRect.right) {
            container.scrollLeft = scrollLeft + (elementRect.right - containerRect.right) + 20; // 20pxの余白
          }
        }
      }
    }, 50); // 50msの遅延
    
    return () => clearTimeout(timeoutId);
  }, [horizontalScrollMode, scoringMode, displayMode, currentStudentIndex, currentQuestionNumber]);

  if (!templateImage) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0] flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-lg text-[#707070]">見本画像が設定されていません</p>
          <Link
            href="/template/select"
            className="inline-block px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            見本画像を選択
          </Link>
        </div>
      </div>
    );
  }

  if (studentImages.length === 0) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0] flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-lg text-[#707070]">生徒の解答画像がアップロードされていません</p>
          <Link
            href="/student-upload"
            className="inline-block px-4 py-2 bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
          >
            生徒解答をアップロード
          </Link>
        </div>
      </div>
    );
  }

  if (!currentStudent && scoringMode === 'by-student') {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-[#e0e0e0] flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-lg text-[#707070]">画像が見つかりません</p>
        </div>
      </div>
    );
  }

  const currentQuestionKey = currentBox ? `${currentBox.majorNumber || ''}-${currentBox.questionNumber}` : '';
  
  // 問題毎モード用：現在の生徒のスコア
  const currentStudentInQuestionMode = studentImages[currentStudentIndex];
  const currentScoreInQuestionMode = currentStudentInQuestionMode
    ? allQuestionScores.get(`${currentStudentInQuestionMode.id}-${currentQuestionKey}`)
    : null;
  
  // 生徒毎モード用：現在の生徒のスコア（統一形式）
  const currentScoreInStudentMode = currentStudent
    ? allQuestionScores.get(`${currentStudent.id}-${currentQuestionKey}`)
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#1a1a1a]">
      <WorkflowHeader />
      
      {/* 問題変更確認モーダル */}
      {pendingQuestionChange !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#252525] border border-[#3a3a3a] rounded-lg p-6 max-w-md">
            <h3 className="text-base font-semibold text-[#e0e0e0] mb-4">
              未採点の問題があります
            </h3>
            <p className="text-sm text-[#707070] mb-6">
              現在の問題（問{currentQuestionNumber}）がまだ採点されていません。
              別の問題に移動しますか？
            </p>
            <div className="flex items-center gap-3 justify-end">
              <button
                onClick={() => setPendingQuestionChange(null)}
                className="px-4 py-2 text-xs bg-[#1a1a1a] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] transition-colors"
              >
                キャンセル
              </button>
              <button
                onClick={() => {
                  setCurrentQuestionNumber(pendingQuestionChange);
                  if (scoringMode === 'by-question') {
                    setCurrentStudentIndex(0);
                  }
                  setPendingQuestionChange(null);
                }}
                className="px-4 py-2 text-xs bg-[#ff764d] text-white rounded hover:bg-[#ff8c6b] transition-colors"
              >
                移動する
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ヘッダー */}
      <div className="sticky top-[48px] z-40 border-b border-[#3a3a3a] bg-[#252525]">
        <div className="max-w-7xl mx-auto px-2 md:px-4 py-2.5 flex items-center justify-between gap-2 md:gap-4 flex-wrap">
          <div className="flex items-center gap-2 md:gap-4 flex-wrap">
            <Link
              href="/position-adjust"
              className="text-xs text-[#a0a0a0] hover:text-[#e0e0e0] transition-colors"
            >
              ← 位置合わせに戻る
            </Link>
            <h1 className="text-base font-semibold text-[#e0e0e0]">切り出し採点</h1>
            
            {/* モード切り替え */}
            <div className="flex items-center gap-1 md:gap-2 border-l border-r border-[#3a3a3a] px-2 md:px-4">
              <button
                onClick={() => setScoringMode('by-question')}
                className={`px-2 md:px-3 py-1 text-[10px] md:text-xs rounded transition-colors ${
                  scoringMode === 'by-question'
                    ? 'bg-[#ff764d] text-white'
                    : 'bg-[#1a1a1a] text-[#707070] hover:bg-[#2d2d2d]'
                }`}
              >
                問題毎
              </button>
              <button
                onClick={() => setScoringMode('by-student')}
                className={`px-2 md:px-3 py-1 text-[10px] md:text-xs rounded transition-colors ${
                  scoringMode === 'by-student'
                    ? 'bg-[#ff764d] text-white'
                    : 'bg-[#1a1a1a] text-[#707070] hover:bg-[#2d2d2d]'
                }`}
              >
                生徒毎
              </button>
            </div>

            {/* 表示モード切り替え（問題毎モード時のみ表示） */}
            {scoringMode === 'by-question' && (
              <div className="flex items-center gap-1 md:gap-2 border-r border-[#3a3a3a] px-2 md:px-4">
                <button
                  onClick={() => setDisplayMode('horizontal')}
                  className={`px-2 md:px-3 py-1 text-[10px] md:text-xs rounded transition-colors ${
                    displayMode === 'horizontal'
                      ? 'bg-[#ff764d] text-white'
                      : 'bg-[#1a1a1a] text-[#707070] hover:bg-[#2d2d2d]'
                  }`}
                  title="横スクロール表示"
                >
                  <span className="hidden sm:inline">📜 横スクロール</span>
                  <span className="sm:hidden">📜</span>
                </button>
                <button
                  onClick={() => setDisplayMode('grid')}
                  className={`px-2 md:px-3 py-1 text-[10px] md:text-xs rounded transition-colors ${
                    displayMode === 'grid'
                      ? 'bg-[#ff764d] text-white'
                      : 'bg-[#1a1a1a] text-[#707070] hover:bg-[#2d2d2d]'
                  }`}
                  title="グリッド表示"
                >
                  <span className="hidden sm:inline">⬜ グリッド</span>
                  <span className="sm:hidden">⬜</span>
                </button>
                <button
                  onClick={() => setDisplayMode('large')}
                  className={`px-2 md:px-3 py-1 text-[10px] md:text-xs rounded transition-colors ${
                    displayMode === 'large'
                      ? 'bg-[#ff764d] text-white'
                      : 'bg-[#1a1a1a] text-[#707070] hover:bg-[#2d2d2d]'
                  }`}
                  title="拡大表示"
                >
                  <span className="hidden sm:inline">🔍 拡大</span>
                  <span className="sm:hidden">🔍</span>
                </button>
                {/* 横スクロールモード切り替え（横スクロール表示時のみ） */}
                {displayMode === 'horizontal' && (
                  <div className="flex items-center gap-1 border-l border-[#3a3a3a] pl-2 ml-2">
                    <button
                      onClick={() => setHorizontalScrollMode('fixed')}
                      className={`px-2 py-1 text-[10px] rounded transition-colors ${
                        horizontalScrollMode === 'fixed'
                          ? 'bg-[#4ade80] text-white'
                          : 'bg-[#1a1a1a] text-[#707070] hover:bg-[#2d2d2d]'
                      }`}
                      title="固定モード：現在の生徒を左端に表示"
                    >
                      固定
                    </button>
                    <button
                      onClick={() => setHorizontalScrollMode('standard')}
                      className={`px-2 py-1 text-[10px] rounded transition-colors ${
                        horizontalScrollMode === 'standard'
                          ? 'bg-[#4ade80] text-white'
                          : 'bg-[#1a1a1a] text-[#707070] hover:bg-[#2d2d2d]'
                      }`}
                      title="標準モード：通常の横スクロール"
                    >
                      標準
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* マウス採点モードボタン */}
            <div className="flex items-center gap-2 border-r border-[#3a3a3a] px-4">
              <span className="text-xs text-[#707070] mr-1">採点モード:</span>
              <button
                onClick={() => setMouseScoringMode('correct')}
                className={`px-4 py-2 text-base rounded-lg transition-all font-bold relative ${
                  mouseScoringMode === 'correct'
                    ? 'bg-green-500 text-white shadow-lg shadow-green-500/50 border-2 border-green-400 scale-105 ring-2 ring-green-300 ring-offset-2 ring-offset-[#252525]'
                    : 'bg-[#1a1a1a] text-green-400 hover:bg-[#2d2d2d] border-2 border-green-500/50 hover:border-green-500'
                }`}
                title="○ボタンを押してから解答をクリックすると正解になります"
              >
                ○
                {mouseScoringMode === 'correct' && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border-2 border-white"></span>
                )}
              </button>
              <button
                onClick={() => setMouseScoringMode('incorrect')}
                className={`px-4 py-2 text-base rounded-lg transition-all font-bold relative ${
                  mouseScoringMode === 'incorrect'
                    ? 'bg-red-500 text-white shadow-lg shadow-red-500/50 border-2 border-red-400 scale-105 ring-2 ring-red-300 ring-offset-2 ring-offset-[#252525]'
                    : 'bg-[#1a1a1a] text-red-400 hover:bg-[#2d2d2d] border-2 border-red-500/50 hover:border-red-500'
                }`}
                title="✕ボタンを押してから解答をクリックすると不正解になります"
              >
                ✕
                {mouseScoringMode === 'incorrect' && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-400 rounded-full border-2 border-white"></span>
                )}
              </button>
              <button
                onClick={() => setMouseScoringMode('pending')}
                className={`px-4 py-2 text-base rounded-lg transition-all font-bold relative ${
                  mouseScoringMode === 'pending'
                    ? 'bg-yellow-500 text-white shadow-lg shadow-yellow-500/50 border-2 border-yellow-400 scale-105 ring-2 ring-yellow-300 ring-offset-2 ring-offset-[#252525]'
                    : 'bg-[#1a1a1a] text-yellow-400 hover:bg-[#2d2d2d] border-2 border-yellow-500/50 hover:border-yellow-500'
                }`}
                title="？ボタンを押してから解答をクリックすると保留になります"
              >
                ？
                {mouseScoringMode === 'pending' && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-yellow-400 rounded-full border-2 border-white"></span>
                )}
              </button>
            </div>

            {scoringMode === 'by-question' ? (
              <>
                <span className="text-xs text-[#707070]">
                  問{currentQuestionNumber} / {sortedBoxes.length}
                </span>
                <span className="text-xs text-[#707070]">
                  採点済み: {getScoredCountForQuestion(currentQuestionNumber)} / {studentImages.length}
                </span>
                <span className="text-xs font-semibold text-[#4ade80]">
                  正答率: {getCorrectRateForQuestion(currentQuestionNumber)}%
                </span>
                <div className="flex items-center gap-2 border-l border-[#3a3a3a] pl-4">
                  <span className="text-xs font-semibold text-[#e0e0e0]">
                    {currentStudentInQuestionMode?.studentName || 
                     (currentStudentInQuestionMode?.studentNumber ? `生徒${currentStudentInQuestionMode.studentNumber}` : `生徒${currentStudentIndex + 1}`)}
                  </span>
                  <span className="text-xs text-[#707070]">
                    ({currentStudentIndex + 1} / {studentImages.length})
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#e0e0e0]">
                    {currentStudent?.studentName || 
                     (currentStudent?.studentNumber ? `生徒${currentStudent.studentNumber}` : `生徒${currentIndex + 1}`)}
                  </span>
                  <span className="text-xs text-[#707070]">
                    ({currentIndex + 1} / {studentImages.length})
                  </span>
                </div>
                <span className="text-xs font-semibold text-[#ff764d]">
                  問{currentQuestionNumber} / {sortedBoxes.length}
                </span>
                <span className="text-xs text-[#707070]">
                  採点済み: {currentStudent ? getScoredCountForStudent(currentStudent.id) : 0} / {sortedBoxes.length}
                </span>
                <span className="text-xs font-semibold text-[#4ade80]">
                  正答率: {currentStudent ? getCorrectRateForStudent(currentStudent.id) : 0}%
                </span>
              </>
            )}
          </div>
          {scoringMode === 'by-student' && (
            <div className="flex items-center gap-2">
              <button
                onClick={goToPrevious}
                disabled={currentIndex === 0}
                className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                ← 前へ
              </button>
              <button
                onClick={goToNext}
                disabled={currentIndex === studentImages.length - 1}
                className="px-3 py-1.5 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                次へ →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* メインコンテンツ */}
      <div className="flex-1 flex overflow-hidden">
        {/* 左側：見本画像（固定） */}
        <div className="w-1/3 border-r border-[#3a3a3a] bg-[#252525] p-4 overflow-y-auto">
          <div className="sticky top-0 bg-[#252525] pb-4 mb-4 border-b border-[#3a3a3a]">
            <h2 className="text-sm font-semibold text-[#e0e0e0] mb-2">見本（解答）</h2>
            <p className="text-xs text-[#707070]">常に表示されます</p>
          </div>
          {templateCropUrl ? (
            <div className="space-y-4">
              <div className="bg-[#1a1a1a] border border-[#3a3a3a] rounded p-2">
                <div className="text-xs text-[#707070] mb-2">
                  {currentBox?.majorNumber !== undefined
                    ? `大問${currentBox.majorNumber} 問${currentBox.questionNumber}`
                    : `問${currentBox?.questionNumber}`}
                </div>
                <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center overflow-hidden">
                  <img
                    src={templateCropUrl}
                    alt="見本"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center p-8">
              <p className="text-sm text-[#707070]">読み込み中...</p>
            </div>
          )}
        </div>

        {/* 右側：生徒解答 */}
        <div className="flex-1 overflow-y-auto bg-[#1a1a1a] p-4">
          {scoringMode === 'by-question' ? (
            // 問題毎モード：表示モードに応じて表示を切り替え
            <div className="max-w-7xl mx-auto">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#e0e0e0]">
                  {currentBox?.majorNumber !== undefined
                    ? `大問${currentBox.majorNumber} 問${currentBox.questionNumber}`
                    : `問${currentBox?.questionNumber}`}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (currentQuestionNumber > 1) {
                        setCurrentQuestionNumber(currentQuestionNumber - 1);
                        setCurrentStudentIndex(0);
                      }
                    }}
                    disabled={currentQuestionNumber === 1}
                    className="px-3 py-1 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    ← 前の問題 (PageUp)
                  </button>
                  <button
                    onClick={() => {
                      if (currentQuestionNumber < sortedBoxes.length) {
                        setCurrentQuestionNumber(currentQuestionNumber + 1);
                        setCurrentStudentIndex(0);
                      }
                    }}
                    disabled={currentQuestionNumber === sortedBoxes.length}
                    className="px-3 py-1 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    次の問題 → (PageDown)
                  </button>
                </div>
              </div>
              
              {displayMode === 'horizontal' ? (
                // 横スクロール表示
                <div 
                  ref={horizontalScrollRef}
                  className="overflow-x-auto pb-4 scroll-smooth"
                  style={{ scrollBehavior: 'smooth' }}
                >
                  <div className="flex gap-4 min-w-max">
                    {horizontalScrollMode === 'fixed' ? (
                      // 固定モード：現在の生徒を左端に配置、循環表示
                      (() => {
                        // 現在の生徒を基準に循環表示（現在の生徒が左端に来るように）
                        const reorderedStudents = [
                          ...studentImages.slice(currentStudentIndex),
                          ...studentImages.slice(0, currentStudentIndex)
                        ];
                        
                        return reorderedStudents.map((student, displayIndex) => {
                          // 元のインデックスを計算
                          const originalIndex = (currentStudentIndex + displayIndex) % studentImages.length;
                          const cropUrl = studentCropUrls.get(student.id);
                          const scoreKey = `${student.id}-${currentQuestionKey}`;
                          const score = allQuestionScores.get(scoreKey);
                          const isCurrent = displayIndex === 0; // 最初の要素が現在の生徒
                          
                          return (
                            <div
                              key={student.id}
                              data-student-index={originalIndex}
                              onClick={() => {
                                // マウス採点モードが有効な場合、クリックで採点
                                // ？マーク（pending）の場合は採点していないのと同じ状態なので、何もしない
                                if (mouseScoringMode && mouseScoringMode !== 'pending') {
                                  const scoreKey = `${student.id}-${currentQuestionKey}`;
                                  setAllQuestionScores((prev) => {
                                    const newScores = new Map(prev);
                                    newScores.set(scoreKey, {
                                      questionNumber: currentBox?.questionNumber || 0,
                                      majorNumber: currentBox?.majorNumber,
                                      score: mouseScoringMode,
                                    });
                                    return newScores;
                                  });
                                  
                                  // 採点結果を画像データにも保存
                                  const studentImage = studentImages.find(img => img.id === student.id);
                                  if (studentImage) {
                                    const scoringDetails = studentImage.scoringDetails || { questionScores: [] };
                                    // questionScoresが配列でない場合は配列に変換
                                    const questionScores = Array.isArray(scoringDetails.questionScores) 
                                      ? [...scoringDetails.questionScores]
                                      : [];
                                    
                                    const existingIndex = questionScores.findIndex(
                                      (qs: any) => qs.questionNumber === (currentBox?.questionNumber || 0) && 
                                      qs.majorNumber === currentBox?.majorNumber
                                    );
                                    
                                    if (existingIndex >= 0) {
                                      questionScores[existingIndex].score = mouseScoringMode;
                                    } else {
                                      questionScores.push({
                                        questionNumber: currentBox?.questionNumber || 0,
                                        majorNumber: currentBox?.majorNumber,
                                        score: mouseScoringMode,
                                      });
                                    }
                                    
                                    updateImage(student.id, { scoringDetails: { questionScores } });
                                  }
                                } else if (mouseScoringMode === 'pending') {
                                  // 保留の場合は採点結果を削除（未採点状態に戻す）
                                  const scoreKey = `${student.id}-${currentQuestionKey}`;
                                  setAllQuestionScores((prev) => {
                                    const newScores = new Map(prev);
                                    newScores.delete(scoreKey);
                                    return newScores;
                                  });
                                  
                                  // 画像データからも削除
                                  const studentImage = studentImages.find(img => img.id === student.id);
                                  if (studentImage) {
                                    const scoringDetails = studentImage.scoringDetails || { questionScores: [] };
                                    const questionScores = Array.isArray(scoringDetails.questionScores) 
                                      ? [...scoringDetails.questionScores]
                                      : [];
                                    
                                    const filteredScores = questionScores.filter(
                                      (qs: any) => !(qs.questionNumber === (currentBox?.questionNumber || 0) && 
                                      qs.majorNumber === currentBox?.majorNumber)
                                    );
                                    
                                    updateImage(student.id, { scoringDetails: { questionScores: filteredScores } });
                                  }
                                }
                              }}
                              className={`bg-[#252525] border-2 rounded-lg p-3 transition-all flex-shrink-0 w-64 ${
                                isCurrent
                                  ? 'border-[#ff764d] shadow-lg shadow-[#ff764d]/20'
                                  : 'border-[#3a3a3a]'
                              } ${mouseScoringMode ? 'cursor-pointer hover:opacity-80' : ''}`}
                            >
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex flex-col">
                                  <div className="text-xs font-semibold text-[#e0e0e0]">
                                    {student.studentName || (student.studentNumber ? `生徒${student.studentNumber}` : `生徒${originalIndex + 1}`)}
                                  </div>
                                  {student.studentName && student.studentNumber && (
                                    <div className="text-[10px] text-[#707070]">
                                      生徒{student.studentNumber}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-1">
                                  {score?.score === 'correct' && (
                                    <span className="text-green-400 text-sm font-bold">○</span>
                                  )}
                                  {score?.score === 'incorrect' && (
                                    <span className="text-red-400 text-sm font-bold">✕</span>
                                  )}
                                  {score?.score === 'pending' && (
                                    <span className="text-yellow-400 text-sm font-bold">保留</span>
                                  )}
                                </div>
                              </div>
                              {cropUrl ? (
                                <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center overflow-hidden">
                                  <img
                                    src={cropUrl}
                                    alt={`生徒${originalIndex + 1}の解答`}
                                    className="max-w-full max-h-full object-contain"
                                  />
                                </div>
                              ) : (
                                <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center">
                                  <p className="text-xs text-[#707070]">読み込み中...</p>
                                </div>
                              )}
                            </div>
                          );
                        });
                      })()
                    ) : (
                      // 標準モード：普通の横スクロール
                      studentImages.map((student, index) => {
                        const cropUrl = studentCropUrls.get(student.id);
                        const scoreKey = `${student.id}-${currentQuestionKey}`;
                        const score = allQuestionScores.get(scoreKey);
                        const isCurrent = index === currentStudentIndex;
                        
                        return (
                          <div
                            key={student.id}
                            data-student-index={index}
                            onClick={() => {
                              // マウス採点モードが有効な場合、クリックで採点
                              // ？マーク（pending）の場合は採点していないのと同じ状態なので、何もしない
                              if (mouseScoringMode && mouseScoringMode !== 'pending') {
                                const scoreKey = `${student.id}-${currentQuestionKey}`;
                                setAllQuestionScores((prev) => {
                                  const newScores = new Map(prev);
                                  newScores.set(scoreKey, {
                                    questionNumber: currentBox?.questionNumber || 0,
                                    majorNumber: currentBox?.majorNumber,
                                    score: mouseScoringMode,
                                  });
                                  return newScores;
                                });
                                
                                // 採点結果を画像データにも保存
                                const studentImage = studentImages.find(img => img.id === student.id);
                                if (studentImage) {
                                  const scoringDetails = studentImage.scoringDetails || { questionScores: [] };
                                  // questionScoresが配列でない場合は配列に変換
                                  const questionScores = Array.isArray(scoringDetails.questionScores) 
                                    ? [...scoringDetails.questionScores]
                                    : [];
                                  
                                  const existingIndex = questionScores.findIndex(
                                    (qs: any) => qs.questionNumber === (currentBox?.questionNumber || 0) && 
                                    qs.majorNumber === currentBox?.majorNumber
                                  );
                                  
                                  if (existingIndex >= 0) {
                                    questionScores[existingIndex].score = mouseScoringMode;
                                  } else {
                                    questionScores.push({
                                      questionNumber: currentBox?.questionNumber || 0,
                                      majorNumber: currentBox?.majorNumber,
                                      score: mouseScoringMode,
                                    });
                                  }
                                  
                                  updateImage(student.id, { scoringDetails: { questionScores } });
                                }
                              } else if (mouseScoringMode === 'pending') {
                                // 保留の場合は採点結果を削除（未採点状態に戻す）
                                const scoreKey = `${student.id}-${currentQuestionKey}`;
                                setAllQuestionScores((prev) => {
                                  const newScores = new Map(prev);
                                  newScores.delete(scoreKey);
                                  return newScores;
                                });
                                
                                // 画像データからも削除
                                const studentImage = studentImages.find(img => img.id === student.id);
                                if (studentImage) {
                                  const scoringDetails = studentImage.scoringDetails || { questionScores: [] };
                                  const questionScores = Array.isArray(scoringDetails.questionScores) 
                                    ? [...scoringDetails.questionScores]
                                    : [];
                                  
                                  const filteredScores = questionScores.filter(
                                    (qs: any) => !(qs.questionNumber === (currentBox?.questionNumber || 0) && 
                                    qs.majorNumber === currentBox?.majorNumber)
                                  );
                                  
                                  updateImage(student.id, { scoringDetails: { questionScores: filteredScores } });
                                }
                              }
                            }}
                            className={`bg-[#252525] border-2 rounded-lg p-3 transition-all flex-shrink-0 w-64 ${
                              isCurrent
                                ? 'border-[#ff764d] shadow-lg shadow-[#ff764d]/20'
                                : 'border-[#3a3a3a]'
                            } ${mouseScoringMode ? 'cursor-pointer hover:opacity-80' : ''}`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex flex-col">
                                <div className="text-xs font-semibold text-[#e0e0e0]">
                                  {student.studentName || (student.studentNumber ? `生徒${student.studentNumber}` : `生徒${index + 1}`)}
                                </div>
                                {student.studentName && student.studentNumber && (
                                  <div className="text-[10px] text-[#707070]">
                                    生徒{student.studentNumber}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                {score?.score === 'correct' && (
                                  <span className="text-green-400 text-sm font-bold">○</span>
                                )}
                                {score?.score === 'incorrect' && (
                                  <span className="text-red-400 text-sm font-bold">✕</span>
                                )}
                                {score?.score === 'pending' && (
                                  <span className="text-yellow-400 text-sm font-bold">保留</span>
                                )}
                              </div>
                            </div>
                            {cropUrl ? (
                              <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center overflow-hidden">
                                <img
                                  src={cropUrl}
                                  alt={`生徒${index + 1}の解答`}
                                  className="max-w-full max-h-full object-contain"
                                />
                              </div>
                            ) : (
                              <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center">
                                <p className="text-xs text-[#707070]">読み込み中...</p>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : displayMode === 'grid' ? (
                // グリッド表示（画面幅に合わせて自動調整）
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4">
                  {studentImages.map((student, index) => {
                    const cropUrl = studentCropUrls.get(student.id);
                    const scoreKey = `${student.id}-${currentQuestionKey}`;
                    const score = allQuestionScores.get(scoreKey);
                    const isCurrent = index === currentStudentIndex;
                    
                    return (
                      <div
                        key={student.id}
                            onClick={() => {
                              // マウス採点モードが有効な場合、クリックで採点
                              // ？マーク（pending）の場合は採点していないのと同じ状態なので、何もしない
                              if (mouseScoringMode && mouseScoringMode !== 'pending') {
                                const scoreKey = `${student.id}-${currentQuestionKey}`;
                                setAllQuestionScores((prev) => {
                                  const newScores = new Map(prev);
                                  newScores.set(scoreKey, {
                                    questionNumber: currentBox?.questionNumber || 0,
                                    majorNumber: currentBox?.majorNumber,
                                    score: mouseScoringMode,
                                  });
                                  return newScores;
                                });
                                
                                // 採点結果を画像データにも保存
                                const studentImage = studentImages.find(img => img.id === student.id);
                                if (studentImage) {
                                  const scoringDetails = studentImage.scoringDetails || { questionScores: [] };
                                  // questionScoresが配列でない場合は配列に変換
                                  const questionScores = Array.isArray(scoringDetails.questionScores) 
                                    ? [...scoringDetails.questionScores]
                                    : [];
                                  
                                  const existingIndex = questionScores.findIndex(
                                    (qs: any) => qs.questionNumber === (currentBox?.questionNumber || 0) && 
                                    qs.majorNumber === currentBox?.majorNumber
                                  );
                                  
                                  if (existingIndex >= 0) {
                                    questionScores[existingIndex].score = mouseScoringMode;
                                  } else {
                                    questionScores.push({
                                      questionNumber: currentBox?.questionNumber || 0,
                                      majorNumber: currentBox?.majorNumber,
                                      score: mouseScoringMode,
                                    });
                                  }
                                  
                                  updateImage(student.id, { scoringDetails: { questionScores } });
                                }
                              } else if (mouseScoringMode === 'pending') {
                                // 保留の場合は採点結果を削除（未採点状態に戻す）
                                const scoreKey = `${student.id}-${currentQuestionKey}`;
                                setAllQuestionScores((prev) => {
                                  const newScores = new Map(prev);
                                  newScores.delete(scoreKey);
                                  return newScores;
                                });
                                
                                // 画像データからも削除
                                const studentImage = studentImages.find(img => img.id === student.id);
                                if (studentImage) {
                                  const scoringDetails = studentImage.scoringDetails || { questionScores: [] };
                                  const questionScores = Array.isArray(scoringDetails.questionScores) 
                                    ? [...scoringDetails.questionScores]
                                    : [];
                                  
                                  const filteredScores = questionScores.filter(
                                    (qs: any) => !(qs.questionNumber === (currentBox?.questionNumber || 0) && 
                                    qs.majorNumber === currentBox?.majorNumber)
                                  );
                                  
                                  updateImage(student.id, { scoringDetails: { questionScores: filteredScores } });
                                }
                              }
                            }}
                        className={`bg-[#252525] border-2 rounded-lg p-3 transition-all ${
                          isCurrent
                            ? 'border-[#ff764d] shadow-lg shadow-[#ff764d]/20'
                            : 'border-[#3a3a3a]'
                        } ${mouseScoringMode ? 'cursor-pointer hover:opacity-80' : ''}`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex flex-col">
                            <div className="text-xs font-semibold text-[#e0e0e0]">
                              {student.studentName || (student.studentNumber ? `生徒${student.studentNumber}` : `生徒${index + 1}`)}
                            </div>
                            {student.studentName && student.studentNumber && (
                              <div className="text-[10px] text-[#707070]">
                                生徒{student.studentNumber}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {score?.score === 'correct' && (
                              <span className="text-green-400 text-sm font-bold">○</span>
                            )}
                            {score?.score === 'incorrect' && (
                              <span className="text-red-400 text-sm font-bold">✕</span>
                            )}
                            {score?.score === 'pending' && (
                              <span className="text-yellow-400 text-sm font-bold">保留</span>
                            )}
                          </div>
                        </div>
                        {cropUrl ? (
                          <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center overflow-hidden">
                            <img
                              src={cropUrl}
                              alt={`生徒${index + 1}の解答`}
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center">
                            <p className="text-xs text-[#707070]">読み込み中...</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                // 拡大表示（1列で大きく表示）
                <div className="space-y-4">
                  {studentImages.map((student, index) => {
                    const cropUrl = studentCropUrls.get(student.id);
                    const scoreKey = `${student.id}-${currentQuestionKey}`;
                    const score = allQuestionScores.get(scoreKey);
                    const isCurrent = index === currentStudentIndex;
                    
                    return (
                      <div
                        key={student.id}
                            onClick={() => {
                              // マウス採点モードが有効な場合、クリックで採点
                              // ？マーク（pending）の場合は採点していないのと同じ状態なので、何もしない
                              if (mouseScoringMode && mouseScoringMode !== 'pending') {
                                const scoreKey = `${student.id}-${currentQuestionKey}`;
                                setAllQuestionScores((prev) => {
                                  const newScores = new Map(prev);
                                  newScores.set(scoreKey, {
                                    questionNumber: currentBox?.questionNumber || 0,
                                    majorNumber: currentBox?.majorNumber,
                                    score: mouseScoringMode,
                                  });
                                  return newScores;
                                });
                                
                                // 採点結果を画像データにも保存
                                const studentImage = studentImages.find(img => img.id === student.id);
                                if (studentImage) {
                                  const scoringDetails = studentImage.scoringDetails || { questionScores: [] };
                                  // questionScoresが配列でない場合は配列に変換
                                  const questionScores = Array.isArray(scoringDetails.questionScores) 
                                    ? [...scoringDetails.questionScores]
                                    : [];
                                  
                                  const existingIndex = questionScores.findIndex(
                                    (qs: any) => qs.questionNumber === (currentBox?.questionNumber || 0) && 
                                    qs.majorNumber === currentBox?.majorNumber
                                  );
                                  
                                  if (existingIndex >= 0) {
                                    questionScores[existingIndex].score = mouseScoringMode;
                                  } else {
                                    questionScores.push({
                                      questionNumber: currentBox?.questionNumber || 0,
                                      majorNumber: currentBox?.majorNumber,
                                      score: mouseScoringMode,
                                    });
                                  }
                                  
                                  updateImage(student.id, { scoringDetails: { questionScores } });
                                }
                              } else if (mouseScoringMode === 'pending') {
                                // 保留の場合は採点結果を削除（未採点状態に戻す）
                                const scoreKey = `${student.id}-${currentQuestionKey}`;
                                setAllQuestionScores((prev) => {
                                  const newScores = new Map(prev);
                                  newScores.delete(scoreKey);
                                  return newScores;
                                });
                                
                                // 画像データからも削除
                                const studentImage = studentImages.find(img => img.id === student.id);
                                if (studentImage) {
                                  const scoringDetails = studentImage.scoringDetails || { questionScores: [] };
                                  const questionScores = Array.isArray(scoringDetails.questionScores) 
                                    ? [...scoringDetails.questionScores]
                                    : [];
                                  
                                  const filteredScores = questionScores.filter(
                                    (qs: any) => !(qs.questionNumber === (currentBox?.questionNumber || 0) && 
                                    qs.majorNumber === currentBox?.majorNumber)
                                  );
                                  
                                  updateImage(student.id, { scoringDetails: { questionScores: filteredScores } });
                                }
                              }
                            }}
                        className={`bg-[#252525] border-2 rounded-lg p-4 transition-all ${
                          isCurrent
                            ? 'border-[#ff764d] shadow-lg shadow-[#ff764d]/20'
                            : 'border-[#3a3a3a]'
                        } ${mouseScoringMode ? 'cursor-pointer hover:opacity-80' : ''}`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="text-base font-semibold text-[#e0e0e0]">
                            {student.studentName || student.studentNumber || `生徒${index + 1}`}
                          </div>
                          <div className="flex items-center gap-2">
                            {score?.score === 'correct' && (
                              <span className="text-green-400 text-lg font-bold">○</span>
                            )}
                            {score?.score === 'incorrect' && (
                              <span className="text-red-400 text-lg font-bold">✕</span>
                            )}
                            {score?.score === 'pending' && (
                              <span className="text-yellow-400 text-lg font-bold">保留</span>
                            )}
                          </div>
                        </div>
                        {cropUrl ? (
                          <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center overflow-hidden">
                            <img
                              src={cropUrl}
                              alt={`生徒${index + 1}の解答`}
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center">
                            <p className="text-sm text-[#707070]">読み込み中...</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ショートカット説明 */}
              <div className="mt-6 bg-[#1a1a1a] border border-[#3a3a3a] rounded p-4">
                <h4 className="text-xs font-semibold text-[#e0e0e0] mb-2">ショートカット</h4>
                <ul className="text-[10px] text-[#707070] space-y-1">
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">Z</kbd>: ○（正解）</li>
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">X</kbd>: ✕（不正解）</li>
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">スペース</kbd>: 保留</li>
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">←/→</kbd> または <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">↑/↓</kbd>: 前後の生徒へ</li>
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">PageUp</kbd>: 前の問題 / <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">PageDown</kbd>: 次の問題</li>
                </ul>
              </div>

              {/* 全問題の一覧 */}
              <div className="mt-6 space-y-2">
                <h4 className="text-xs font-semibold text-[#e0e0e0]">全問題</h4>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-1 md:gap-2">
                  {sortedBoxes.map((box) => {
                    const questionKey = `${box.majorNumber || ''}-${box.questionNumber}`;
                    const scoredCount = getScoredCountForQuestion(box.questionNumber);
                    const correctRate = getCorrectRateForQuestion(box.questionNumber);
                    const isCurrent = box.questionNumber === currentQuestionNumber;
                    
                    return (
                      <button
                        key={box.id}
                        onClick={() => {
                          const unscoredCount = studentImages.length - getScoredCountForQuestion(currentQuestionNumber);
                          if (unscoredCount > 0) {
                            setPendingQuestionChange(box.questionNumber);
                          } else {
                            setCurrentQuestionNumber(box.questionNumber);
                            setCurrentStudentIndex(0);
                          }
                        }}
                        className={`p-2 text-xs rounded border transition-colors ${
                          isCurrent
                            ? 'bg-[#ff764d] border-[#ff764d] text-white'
                            : scoredCount === studentImages.length
                            ? 'bg-[#4ade80]/20 border-[#4ade80] text-[#4ade80]'
                            : scoredCount > 0
                            ? 'bg-[#fbbf24]/20 border-[#fbbf24] text-[#fbbf24]'
                            : 'bg-[#252525] border-[#3a3a3a] text-[#707070] hover:bg-[#2d2d2d]'
                        }`}
                        title={`採点済み: ${scoredCount} / ${studentImages.length} | 正答率: ${correctRate}%`}
                      >
                        <div className="flex flex-col items-center gap-1">
                          <span>
                            {box.majorNumber !== undefined
                              ? `${box.majorNumber}-${box.questionNumber}`
                              : box.questionNumber}
                          </span>
                          {scoredCount > 0 && (
                            <span className="text-[10px] opacity-75">
                              {correctRate}%
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            // 生徒毎モード：横スクロール形式で全問題を表示
            <div className="max-w-7xl mx-auto">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex flex-col">
                    <h3 className="text-base font-semibold text-[#e0e0e0]">
                      {currentStudent?.studentName || (currentStudent?.studentNumber ? `生徒${currentStudent.studentNumber}` : `生徒${currentIndex + 1}`)}
                    </h3>
                    {currentStudent?.studentName && currentStudent?.studentNumber && (
                      <span className="text-xs text-[#707070]">
                        生徒{currentStudent.studentNumber}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-[#4ade80]">
                    正答率: {currentStudent ? getCorrectRateForStudent(currentStudent.id) : 0}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {/* 横スクロールモード切り替え */}
                  <div className="flex items-center gap-1 border-r border-[#3a3a3a] pr-2 mr-2">
                    <button
                      onClick={() => setHorizontalScrollMode('fixed')}
                      className={`px-2 py-1 text-[10px] rounded transition-colors ${
                        horizontalScrollMode === 'fixed'
                          ? 'bg-[#4ade80] text-white'
                          : 'bg-[#1a1a1a] text-[#707070] hover:bg-[#2d2d2d]'
                      }`}
                      title="固定モード：現在の問題を左端に表示"
                    >
                      固定
                    </button>
                    <button
                      onClick={() => setHorizontalScrollMode('standard')}
                      className={`px-2 py-1 text-[10px] rounded transition-colors ${
                        horizontalScrollMode === 'standard'
                          ? 'bg-[#4ade80] text-white'
                          : 'bg-[#1a1a1a] text-[#707070] hover:bg-[#2d2d2d]'
                      }`}
                      title="標準モード：普通の横スクロール"
                    >
                      標準
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      if (currentQuestionNumber > 1) {
                        const prevQuestion = currentQuestionNumber - 1;
                        // 現在の問題が未採点かチェック（統一形式）
                        const currentScore = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${currentQuestionKey}`) : null;
                        if (!currentScore || currentScore.score === 'pending') {
                          setPendingQuestionChange(prevQuestion);
                        } else {
                          setCurrentQuestionNumber(prevQuestion);
                        }
                      }
                    }}
                    disabled={currentQuestionNumber === 1}
                    className="px-3 py-1 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    ← 前の問題 (PageUp)
                  </button>
                  <button
                    onClick={() => {
                      if (currentQuestionNumber < sortedBoxes.length) {
                        const nextQuestion = currentQuestionNumber + 1;
                        // 現在の問題が未採点かチェック（統一形式）
                        const currentScore = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${currentQuestionKey}`) : null;
                        if (!currentScore || currentScore.score === 'pending') {
                          setPendingQuestionChange(nextQuestion);
                        } else {
                          setCurrentQuestionNumber(nextQuestion);
                        }
                      }
                    }}
                    disabled={currentQuestionNumber === sortedBoxes.length}
                    className="px-3 py-1 text-xs bg-[#252525] border border-[#3a3a3a] text-[#e0e0e0] rounded hover:bg-[#2d2d2d] hover:border-[#ff764d] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    次の問題 → (PageDown)
                  </button>
                </div>
              </div>
              
              {/* 横スクロール形式で全問題を表示 */}
              <div 
                ref={horizontalScrollRef}
                className="overflow-x-auto pb-4 scroll-smooth"
                style={{ scrollBehavior: 'smooth' }}
              >
                <div className="flex gap-4 min-w-max">
                  {horizontalScrollMode === 'fixed' ? (
                    // 固定モード：現在の問題を左端に配置、循環表示
                    (() => {
                      // 現在の問題を基準に循環表示（現在の問題が左端に来るように）
                      const currentBoxIndex = sortedBoxes.findIndex(box => box.questionNumber === currentQuestionNumber);
                      const reorderedBoxes = [
                        ...sortedBoxes.slice(currentBoxIndex),
                        ...sortedBoxes.slice(0, currentBoxIndex)
                      ];
                      
                      return reorderedBoxes.map((box, displayIndex) => {
                        const questionKey = `${box.majorNumber || ''}-${box.questionNumber}`;
                        const score = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${questionKey}`) : null;
                        const isCurrent = displayIndex === 0; // 最初の要素が現在の問題
                        const cropUrl = studentQuestionCropUrls.get(questionKey);
                        
                        return (
                          <div
                            key={box.id}
                            className={`bg-[#252525] border-2 rounded-lg p-3 transition-all flex-shrink-0 w-64 cursor-pointer ${
                              isCurrent
                                ? 'border-[#ff764d] shadow-lg shadow-[#ff764d]/20'
                                : 'border-[#3a3a3a]'
                            } ${mouseScoringMode ? 'hover:opacity-80' : ''}`}
                            onClick={() => {
                              // マウス採点モードが有効な場合、クリックで採点
                              if (mouseScoringMode && mouseScoringMode !== 'pending' && currentStudent) {
                                const questionKey = `${box.majorNumber || ''}-${box.questionNumber}`;
                                const scoreKey = `${currentStudent.id}-${questionKey}`;
                                setAllQuestionScores((prev) => {
                                  const newScores = new Map(prev);
                                  newScores.set(scoreKey, {
                                    questionNumber: box.questionNumber,
                                    majorNumber: box.majorNumber,
                                    score: mouseScoringMode,
                                  });
                                  return newScores;
                                });
                                
                                // 採点結果を画像データにも保存
                                const scoringDetails = currentStudent.scoringDetails || { questionScores: [] };
                                const questionScores = Array.isArray(scoringDetails.questionScores) 
                                  ? [...scoringDetails.questionScores]
                                  : [];
                                
                                const existingIndex = questionScores.findIndex(
                                  (qs: any) => qs.questionNumber === box.questionNumber && 
                                  qs.majorNumber === box.majorNumber
                                );
                                
                                if (existingIndex >= 0) {
                                  questionScores[existingIndex].score = mouseScoringMode;
                                } else {
                                  questionScores.push({
                                    questionNumber: box.questionNumber,
                                    majorNumber: box.majorNumber,
                                    score: mouseScoringMode,
                                  });
                                }
                                
                                updateImage(currentStudent.id, { scoringDetails: { questionScores } });
                              } else if (mouseScoringMode === 'pending' && currentStudent) {
                                // 保留の場合は採点結果を削除（未採点状態に戻す）
                                const questionKey = `${box.majorNumber || ''}-${box.questionNumber}`;
                                const scoreKey = `${currentStudent.id}-${questionKey}`;
                                setAllQuestionScores((prev) => {
                                  const newScores = new Map(prev);
                                  newScores.delete(scoreKey);
                                  return newScores;
                                });
                                
                                // 画像データからも削除
                                const scoringDetails = currentStudent.scoringDetails || { questionScores: [] };
                                const questionScores = Array.isArray(scoringDetails.questionScores) 
                                  ? [...scoringDetails.questionScores]
                                  : [];
                                
                                const filteredScores = questionScores.filter(
                                  (qs: any) => !(qs.questionNumber === box.questionNumber && 
                                  qs.majorNumber === box.majorNumber)
                                );
                                
                                updateImage(currentStudent.id, { scoringDetails: { questionScores: filteredScores } });
                              } else {
                                // マウス採点モードが無効な場合、問題変更の確認
                                const currentScore = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${currentQuestionKey}`) : null;
                                if (!currentScore || currentScore.score === 'pending') {
                                  setPendingQuestionChange(box.questionNumber);
                                } else {
                                  setCurrentQuestionNumber(box.questionNumber);
                                }
                              }
                            }}
                          >
                        <div className="flex items-center justify-between mb-2">
                          <div className="text-xs font-semibold text-[#e0e0e0]">
                            {box.majorNumber !== undefined
                              ? `大問${box.majorNumber} 問${box.questionNumber}`
                              : `問${box.questionNumber}`}
                          </div>
                          <div className="flex items-center gap-1">
                            {score?.score === 'correct' && (
                              <span className="text-green-400 text-sm font-bold">○</span>
                            )}
                            {score?.score === 'incorrect' && (
                              <span className="text-red-400 text-sm font-bold">✕</span>
                            )}
                            {score?.score === 'pending' && (
                              <span className="text-yellow-400 text-sm font-bold">保留</span>
                            )}
                            {!score && (
                              <span className="text-[#707070] text-xs">未採点</span>
                            )}
                          </div>
                        </div>
                        {cropUrl ? (
                          <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center overflow-hidden">
                            <img
                              src={cropUrl}
                              alt={`問${box.questionNumber}の解答`}
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center">
                            <p className="text-xs text-[#707070]">
                              {isCurrent ? '読み込み中...' : 'クリックで表示'}
                            </p>
                          </div>
                        )}
                          </div>
                        );
                      });
                    })()
                  ) : (
                    // 標準モード：普通の横スクロール
                    sortedBoxes.map((box) => {
                      const questionKey = `${box.majorNumber || ''}-${box.questionNumber}`;
                      const score = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${questionKey}`) : null;
                      const isCurrent = box.questionNumber === currentQuestionNumber;
                      const cropUrl = studentQuestionCropUrls.get(questionKey);
                      
                      return (
                        <div
                          key={box.id}
                          data-question-number={box.questionNumber}
                          className={`bg-[#252525] border-2 rounded-lg p-3 transition-all flex-shrink-0 w-64 cursor-pointer ${
                            isCurrent
                              ? 'border-[#ff764d] shadow-lg shadow-[#ff764d]/20'
                              : 'border-[#3a3a3a]'
                          }`}
                          onClick={() => {
                            // 現在の問題が未採点かチェック（統一形式）
                            const currentScore = currentStudent ? allQuestionScores.get(`${currentStudent.id}-${currentQuestionKey}`) : null;
                            if (!currentScore || currentScore.score === 'pending') {
                              setPendingQuestionChange(box.questionNumber);
                            } else {
                              setCurrentQuestionNumber(box.questionNumber);
                            }
                          }}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="text-xs font-semibold text-[#e0e0e0]">
                              {box.majorNumber !== undefined
                                ? `大問${box.majorNumber} 問${box.questionNumber}`
                                : `問${box.questionNumber}`}
                            </div>
                            <div className="flex items-center gap-1">
                              {score?.score === 'correct' && (
                                <span className="text-green-400 text-sm font-bold">○</span>
                              )}
                              {score?.score === 'incorrect' && (
                                <span className="text-red-400 text-sm font-bold">✕</span>
                              )}
                              {score?.score === 'pending' && (
                                <span className="text-yellow-400 text-sm font-bold">保留</span>
                              )}
                              {!score && (
                                <span className="text-[#707070] text-xs">未採点</span>
                              )}
                            </div>
                          </div>
                          {cropUrl ? (
                            <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center overflow-hidden">
                              <img
                                src={cropUrl}
                                alt={`問${box.questionNumber}の解答`}
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="w-full aspect-video bg-[#0a0a0a] border border-[#3a3a3a] rounded flex items-center justify-center">
                              <p className="text-xs text-[#707070]">
                                {isCurrent ? '読み込み中...' : 'クリックで表示'}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* ショートカット説明 */}
              <div className="mt-6 bg-[#1a1a1a] border border-[#3a3a3a] rounded p-4">
                <h4 className="text-xs font-semibold text-[#e0e0e0] mb-2">ショートカット</h4>
                <ul className="text-[10px] text-[#707070] space-y-1">
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">Z</kbd>: ○（正解）</li>
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">X</kbd>: ✕（不正解）</li>
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">スペース</kbd>: 保留</li>
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">←/→</kbd> または <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">↑/↓</kbd>: 前後の問題へ</li>
                  <li>• <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">PageUp</kbd>: 前の問題 / <kbd className="px-1 py-0.5 bg-[#2d2d2d] rounded text-[#e0e0e0]">PageDown</kbd>: 次の問題</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CroppedScoringPage() {
  return (
    <AuthGuard>
      <CroppedScoringPageContent />
    </AuthGuard>
  );
}

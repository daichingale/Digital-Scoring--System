'use client';

import { useEffect } from 'react';

/**
 * 一部のライブラリやコードが `Image()` を new なしで呼び出しても落ちないようにするためのポリフィル。
 * DOM の Image コンストラクタは new 付きでしか呼べないので、
 * ここでグローバル Image をラップし、関数呼び出しでも内部的に new 付きで生成する。
 */
export function GlobalImagePolyfill() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const OriginalImage = window.Image;

    // すでにラップ済みなら何もしない
    if ((OriginalImage as any).__wrappedByPolyfill) {
      return;
    }

    function WrappedImage(this: any, ...args: any[]) {
      // new 付きで呼ばれた場合は通常通り
      if (new.target) {
        return new (OriginalImage as any)(...args);
      }
      // 関数呼び出しされた場合も内部で new を付けてインスタンスを返す
      return new (OriginalImage as any)(...args);
    }

    (WrappedImage as any).prototype = OriginalImage.prototype;
    (WrappedImage as any).__wrappedByPolyfill = true;

    // グローバル Image を差し替え
    window.Image = WrappedImage as any;

    return () => {
      // アンマウント時に元に戻す（念のため）
      window.Image = OriginalImage;
    };
  }, []);

  return null;
}



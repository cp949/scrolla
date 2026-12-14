import type * as React from "react";
import { version as reactRuntimeVersion } from "react";

// React 19부터만 callback ref의 return value(cleanup function)를 지원한다. 18에서 함수를
// 반환하면 React 18에서 "Unexpected return value from a callback ref" 경고가 난다.
// React 19에서는 반드시 반환해야 한다 —
// 그래야 consumer의 자체 cleanup-반환 ref callback을 null 재호출이 아니라 그 cleanup으로
// 정확히 detach한다.
const REF_CLEANUP_SUPPORTED = Number.parseInt(reactRuntimeVersion, 10) >= 19;

/**
 * library ref를 먼저 attach하고 consumer ref를 그 다음 attach한다. React 19의 cleanup을
 * 반환하는 callback ref와 React 18의 null 재호출 방식을 모두 각각 정확히 한 번만 처리한다.
 */
export function composeRefs<T>(
  libraryRef: React.Ref<T> | undefined,
  consumerRef: React.Ref<T> | undefined,
): React.RefCallback<T> {
  return (value) => {
    const detachLibrary = attachRef(libraryRef, value);
    const detachConsumer = attachRef(consumerRef, value);
    if (!REF_CLEANUP_SUPPORTED) {
      return undefined;
    }
    return () => {
      detachLibrary();
      detachConsumer();
    };
  };
}

function attachRef<T>(
  ref: React.Ref<T> | undefined,
  value: T | null,
): () => void {
  if (typeof ref === "function") {
    const cleanup = ref(value);
    return typeof cleanup === "function" ? cleanup : () => ref(null);
  }
  if (ref !== null && ref !== undefined) {
    // React 18 타입의 `RefObject<T>.current`는 readonly다(19는 mutable). 런타임에는 항상
    // 쓰기 가능한 일반 property이므로 두 버전 모두에서 type-check가 통과하도록 cast한다.
    const mutableRef = ref as { current: T | null };
    mutableRef.current = value;
    return () => {
      mutableRef.current = null;
    };
  }
  return () => {};
}

/**
 * consumer handler에 먼저 이벤트를 전달한다. `preventDefault()`를 호출하면
 * library handler 실행을 건너뛴다. `stopPropagation()`은 실행을 막지 않는다.
 */
export function shouldHandleSlotEvent<
  E extends { readonly defaultPrevented: boolean },
>(event: E, consumerHandler: ((event: E) => void) | undefined): boolean {
  consumerHandler?.(event);
  return !event.defaultPrevented;
}

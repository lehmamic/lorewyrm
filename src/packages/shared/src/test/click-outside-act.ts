type ActGlobal = typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };

// React's act queue can drop the retry of a boundary that suspends in the click itself; browsers have no act queue.
export function clickOutsideAct(element: HTMLElement) {
  const scope = globalThis as ActGlobal;
  const before = scope.IS_REACT_ACT_ENVIRONMENT;
  scope.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    element.click();
  } finally {
    scope.IS_REACT_ACT_ENVIRONMENT = before;
  }
}

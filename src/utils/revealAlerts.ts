// A warning that appears out of view is easy to miss, so each new or changed alert
// scrolls just enough to show itself, inside whatever panel or popup holds it.
function reveal(node: Node) {
  const element = node instanceof Element ? node : node.parentElement;
  const alert = element?.closest('[role="alert"]') ?? element?.querySelector('[role="alert"]');
  if (alert instanceof HTMLElement && alert.offsetParent !== null)
    alert.scrollIntoView({ block: 'nearest' });
}

if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') reveal(mutation.target);
      else mutation.addedNodes.forEach(reveal);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
}

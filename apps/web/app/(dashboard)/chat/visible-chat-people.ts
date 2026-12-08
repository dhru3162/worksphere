const selector = "[data-chat-person]";

export function observeVisibleChatPeople(
  root: HTMLElement,
  changed: () => void,
) {
  const visible = new Map<Element, string>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const userId = entry.target.getAttribute("data-chat-person");
        if (entry.isIntersecting && userId && root.contains(entry.target)) {
          visible.set(entry.target, userId);
        } else {
          visible.delete(entry.target);
        }
      }
      changed();
    },
    { root },
  );
  const observe = (element: Element) => observer.observe(element);
  const unobserve = (element: Element) => {
    observer.unobserve(element);
    if (visible.delete(element)) changed();
  };
  const visit = (node: Node, callback: (element: Element) => void) => {
    if (!(node instanceof Element)) return;
    if (node.matches(selector)) callback(node);
    node.querySelectorAll(selector).forEach(callback);
  };
  root.querySelectorAll(selector).forEach(observe);
  const mutations = new MutationObserver((records) => {
    for (const { addedNodes, removedNodes } of records) {
      removedNodes.forEach((node) => visit(node, unobserve));
      addedNodes.forEach((node) => visit(node, observe));
    }
  });
  mutations.observe(root, { childList: true, subtree: true });
  return {
    ids: () => [...new Set(visible.values())].sort().slice(0, 100),
    disconnect: () => {
      observer.disconnect();
      mutations.disconnect();
    },
  };
}

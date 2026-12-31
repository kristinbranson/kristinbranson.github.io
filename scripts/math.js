// shows the LaTeX between \( \) and \[ \] as equations. The page itself keeps the LaTeX, so that bots can read it
const words = document.createTreeWalker(document.querySelector('.paper'), NodeFilter.SHOW_TEXT), found = [];
while (words.nextNode()) if (/\\[([]/.test(words.currentNode.data)) found.push(words.currentNode);
for (const node of found) {
  const parts = node.data.split(/\\\((.+?)\\\)|\\\[(.+?)\\\]/s).map((part, i) => {            // words, formula in a line, equation of its own, words, ...
    if (i % 3 === 0 || part === undefined) return part ?? '';
    const span = document.createElement('span');
    katex.render(part, span, { displayMode: i % 3 === 2, throwOnError: false, strict: 'ignore' });
    return span;
  });
  node.replaceWith(...parts);
}

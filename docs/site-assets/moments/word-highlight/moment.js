export function mountWordHighlight(section, statement) {
  const words = statement.textContent.trim().split(/\s+/);
  const fragment = document.createDocumentFragment();

  words.forEach((word, index) => {
    const span = document.createElement('span');
    span.textContent = word;
    span.style.setProperty('--word-start', `${index / words.length * 70}%`);
    span.style.setProperty('--word-end', `${(index + 1) / words.length * 70 + 12}%`);
    if (index) fragment.append(' ');
    fragment.append(span);
  });

  statement.replaceChildren(fragment);
  section.setAttribute('data-moment-mounted', '');
}

// For papers copied from another site: what their pages did with scripts of their own.
// PubMed Central: buttons that open a few lines, such as the author information
document.addEventListener('click', (e) => {
  const button = e.target.closest('button[aria-controls]'), part = button && document.getElementById(button.getAttribute('aria-controls'));
  if (!part) return;
  const open = getComputedStyle(part).display === 'none';
  part.hidden = !open;
  part.style.display = open ? 'block' : 'none';
  button.setAttribute('aria-expanded', open);
});

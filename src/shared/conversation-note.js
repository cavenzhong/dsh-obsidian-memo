/** 把一问一答写成适合 Obsidian 阅读的 Markdown；标题文案由调用方本地化。 */
function clean(value) {
  return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').replace(/^\n+|\s+$/g, '') : '';
}

/**
 * @param {readonly { question?: string, answer?: string }[]} pairs - 按时间顺序的问答对。
 * @param {{ question?: string, answer?: string }} [labels] - 两个小标题的文案。
 * @returns 以 `---` 分隔多轮的 Markdown；没有内容时返回空串。
 */
function formatQaMarkdown(pairs, labels = {}) {
  const questionLabel = typeof labels.question === 'string' && labels.question !== '' ? labels.question : '问题';
  const answerLabel = typeof labels.answer === 'string' && labels.answer !== '' ? labels.answer : '回答';
  const sections = [];
  for (const pair of Array.isArray(pairs) ? pairs : []) {
    if (!pair) continue;
    const question = clean(pair.question);
    const answer = clean(pair.answer);
    if (question === '' && answer === '') continue;
    const parts = [];
    if (question !== '') parts.push(`## ${questionLabel}\n\n${question}`);
    if (answer !== '') parts.push(`## ${answerLabel}\n\n${answer}`);
    sections.push(parts.join('\n\n'));
  }
  return sections.join('\n\n---\n\n');
}

export { formatQaMarkdown };

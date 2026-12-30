function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function appendField(parent, tag, label, value, className) {
  const field = element(tag, undefined, className);
  field.append(element("strong", `${label} `), value);
  parent.append(field);
}

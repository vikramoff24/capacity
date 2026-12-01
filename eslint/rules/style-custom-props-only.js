/**
 * A JSX `style` prop may only set CSS custom properties (`style={{ '--bar-height': '40%' }}`),
 * which Tailwind classes then consume. Colours, spacing and type always come from tokens.
 */
const isCustomPropertyKey = (property) =>
  property.type === 'Property' &&
  !property.computed &&
  property.key.type === 'Literal' &&
  typeof property.key.value === 'string' &&
  property.key.value.startsWith('--');

/** Looks through `x as T` and `x satisfies T` to the expression underneath. */
const unwrapTypeAssertions = (expression) =>
  expression && (expression.type === 'TSAsExpression' || expression.type === 'TSSatisfiesExpression')
    ? unwrapTypeAssertions(expression.expression)
    : expression;

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Allow only CSS custom properties (keys starting with --) in JSX style props' },
    schema: [],
    messages: {
      notCustomProperty:
        'Inline style may only set CSS custom properties (keys starting with "--"); use tokens and Tailwind classes instead.',
      notObjectLiteral: 'Inline style must be an object literal of CSS custom properties.',
    },
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'style') return;
        const container =
          node.value && node.value.type === 'JSXExpressionContainer' ? node.value.expression : null;
        const expression = unwrapTypeAssertions(container);
        if (!expression || expression.type !== 'ObjectExpression') {
          context.report({ node, messageId: 'notObjectLiteral' });
          return;
        }
        for (const property of expression.properties) {
          if (!isCustomPropertyKey(property))
            context.report({ node: property, messageId: 'notCustomProperty' });
        }
      },
    };
  },
};

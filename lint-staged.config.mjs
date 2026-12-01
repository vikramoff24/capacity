/** Runs on staged files before every commit: format, then lint with fixes and no warnings allowed. */
const config = {
  '*': ['prettier --write --ignore-unknown', 'eslint --fix --max-warnings 0 --no-warn-ignored'],
};

export default config;

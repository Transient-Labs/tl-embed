if (!process.env.CI && process.env.NODE_ENV !== 'production' && process.env.HUSKY !== '0') {
  const husky = (await import('husky')).default;
  const error = husky();
  if (error) throw new Error(error.trim());
}

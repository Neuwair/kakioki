export async function safePublish(
  label: string,
  fn: () => Promise<void>
): Promise<void> {
  try {
    await fn();
  } catch (error) {
    console.error(`Failed to publish ${label}:`, error);
  }
}

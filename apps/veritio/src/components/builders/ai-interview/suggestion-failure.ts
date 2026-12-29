/** What to tell people when the AI has no suggestions for them. Null means the server could not be reached. */
export function suggestionFailure(reply: { error?: string; code?: string } | null): string {
  switch (reply?.code) {
    case 'too_many':
      return "You've reached the limit for this hour. Try again later, or write your own questions."
    case 'no_model':
      return "The AI couldn't write questions this time. Try again, or write your own."
    case 'not_available':
      return `${reply.error}.`
    default:
      return reply
        ? 'Something went wrong on our side. Try again in a moment.'
        : "We can't reach the server. Check your connection and try again."
  }
}

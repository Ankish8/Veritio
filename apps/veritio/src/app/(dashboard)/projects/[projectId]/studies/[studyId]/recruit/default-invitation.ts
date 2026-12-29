/** What the invitation email says until people write their own. */
export function defaultInvitation(studyType: string | null, hasIncentive: boolean) {
  const facts = `Study: {study_name}
Estimated time: {time_estimate}${hasIncentive ? '\nReward: {incentive}' : ''}`

  // Nobody should find out only after the click that an AI asks the questions
  if (studyType === 'ai_interview') {
    return {
      subject: "We'd like to hear about your experience",
      body: `Hi there,

We'd like to hear about your experience. You'll chat with an AI interviewer, whenever it suits you.

${facts}

Click here to start:
{link}

Your answers will help us make better decisions.

Thank you.`,
    }
  }

  return {
    subject: 'Help us improve - Take a quick survey',
    body: `Hi there,

We're conducting research to improve our product and would love your feedback.

${facts}

Click here to participate:
{link}

Your input is valuable and will help us make better decisions.

Thank you!`,
  }
}

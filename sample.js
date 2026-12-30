export const sampleCourse = {
  id: 'sample-roman-republic',
  title: 'Roman Republic Politics',
  emoji: '🏛️',
  description: 'How power really worked in Rome before the emperors.',
  lessons: [
    {
      title: 'Who Held Power',
      exercises: [
        { type: 'mcq', question: 'How many consuls were elected each year?', options: ['One', 'Two', 'Five', 'Ten'], answer: 1,
          explanation: 'Two consuls served together for one year, so each could veto the other.' },
        { type: 'tf', question: 'Roman Senators were chosen by popular vote every year.', answer: false,
          explanation: 'Senators were mostly ex-magistrates serving for life, not annually elected.' },
        { type: 'fill', question: 'The ____ was the Republic\'s main advisory body, made up of elite ex-magistrates.', options: ['Senate', 'Colosseum', 'Legion', 'Forum'], answer: 'Senate',
          explanation: 'The Senate controlled finances, foreign policy, and advised magistrates.' },
        { type: 'match', question: 'Match each office to its role', pairs: [['Consul', 'Chief executive and army commander'], ['Tribune', 'Protected commoners with a veto'], ['Censor', 'Ran the census and Senate rolls'], ['Quaestor', 'Handled public finances']],
          explanation: 'Each office checked the others, spreading power across many hands.' },
        { type: 'scenario', question: 'A consul proposes a law that would hurt plebeian debtors. A tribune objects. What is the most likely Republican outcome?', options: ['The tribune is ignored', 'The tribune vetoes it and it stalls', 'The Senate abolishes the tribunate', 'A king steps in'], answer: 1,
          explanation: 'Tribunes had the power to veto, which was a key protection for commoners.' },
        { type: 'mcq', question: 'Why did Romans limit terms to one year?', options: ['To save money', 'To prevent any one man gaining too much power', 'Because wars were short', 'It was a religious rule'], answer: 1,
          explanation: 'Short terms and collegiality were designed to avoid the return of a king.' },
      ],
    },
    {
      title: 'Cracks in the System',
      exercises: [
        { type: 'tf', question: 'Generals with loyal armies helped erode the Republic.', answer: true,
          explanation: 'Soldiers began to be loyal to their commanders, like Marius and Caesar, rather than to the state.' },
        { type: 'mcq', question: 'Which event is often seen as the start of the end of the Republic?', options: ['Crossing the Rubicon', 'Founding of Rome', 'Punic War start', 'Building the Pantheon'], answer: 0,
          explanation: 'Caesar crossing the Rubicon in 49 BC triggered civil war.' },
        { type: 'fill', question: 'Augustus became the first ____ after the Republic collapsed.', options: ['emperor', 'tribune', 'censor', 'slave'], answer: 'emperor',
          explanation: 'He kept Republican forms but held real power, creating the Principate.' },
        { type: 'scenario', question: 'A popular general demands land for his veterans and the Senate refuses. What risk does this create?', options: ['Troops may back the general over the Senate', 'Taxes fall', 'The Senate gains power', 'Nothing'], answer: 0,
          explanation: 'When the state failed to reward soldiers, they turned to their generals.' },
      ],
    },
  ],
}

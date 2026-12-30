import { minimumSample } from "./comparisonRules.ts";

type Session = {
  engaged: boolean;
  engagedBeforeIntent: boolean;
  intent: boolean;
  converted: boolean;
  complete: boolean;
};

function step() {
  return { entered: 0, advanced: 0, skipped: 0, pending: 0, dropped: 0 };
}

function follow(group: ReturnType<typeof step>, advanced: boolean, skipped: boolean, complete: boolean) {
  group.entered++;
  if (advanced) group.advanced++;
  else if (skipped) group.skipped++;
  else if (complete) group.dropped++;
  else group.pending++;
}

export function conversionRate(count: number, base: number) {
  return base >= minimumSample ? count / base : null;
}

function summarise(group: ReturnType<typeof step>) {
  const resolved = group.entered - group.pending;
  return {
    ...group, resolved,
    progressionRate: conversionRate(group.advanced, resolved),
    skipRate: conversionRate(group.skipped, resolved),
    dropOffRate: conversionRate(group.dropped, resolved),
  };
}

/** First milestones determine routing. Later reading still counts toward total reach. */
export function createConversionFunnel() {
  const sessions = step();
  const engagement = step();
  const highIntent = step();
  let engaged = 0;
  let enquiries = 0;
  let intentFirst = 0;
  let direct = 0;
  let engagedAfterIntent = 0;

  return {
    record(session: Session) {
      const { intent, converted, complete } = session;
      const engagementFirst = intent ? session.engagedBeforeIntent : session.engaged;
      follow(sessions, engagementFirst, intent || converted, complete);
      if (engagementFirst) follow(engagement, intent, converted, complete);
      else if (intent) intentFirst++;
      else if (converted) direct++;
      if (intent) follow(highIntent, converted, false, complete);
      if (session.engaged) engaged++;
      if (session.engaged && !engagementFirst) engagedAfterIntent++;
      if (converted) enquiries++;
    },
    result() {
      return {
        reached: { sessions: sessions.entered, engaged, highIntent: highIntent.entered, enquiries },
        steps: { sessions: summarise(sessions), engagement: summarise(engagement), highIntent: summarise(highIntent) },
        bypasses: { intentFirst, direct, enquiryAfterEngagement: engagement.skipped },
        engagedAfterIntent,
        conversionRate: conversionRate(enquiries, sessions.entered),
      };
    },
  };
}

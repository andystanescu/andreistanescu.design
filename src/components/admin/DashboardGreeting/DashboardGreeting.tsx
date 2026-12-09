"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const serverGreeting = () => "Good morning";
function localGreeting() {
  const hour = Number(new Intl.DateTimeFormat(undefined, { hour: "numeric", hour12: false }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export function DashboardGreeting() {
  const greeting = useSyncExternalStore(subscribe, localGreeting, serverGreeting);

  return <h1 className="heading-01 dashboardTitle">{greeting}, Andrei</h1>;
}

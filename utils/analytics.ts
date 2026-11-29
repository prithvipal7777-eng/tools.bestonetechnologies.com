let analyticsSetting: Promise<boolean> | null = null

const isAnalyticsEnabled = (apiBase: string) => {
  if (!analyticsSetting) {
    analyticsSetting = fetch(`${apiBase}/site/settings`, {
      headers: { Accept: 'application/json' }
    })
      .then(async response => {
        if (!response.ok) throw new Error(`Could not read analytics settings (HTTP ${response.status}).`)
        if (!response.headers.get('content-type')?.includes('application/json')) {
          throw new Error('The analytics settings endpoint returned a non-JSON response.')
        }
        const result = await response.json() as { data?: { analytics_enabled?: boolean | string } }
        const enabled = result.data?.analytics_enabled
        return enabled === undefined ? true : enabled === true || enabled === 'true'
      })
  }
  return analyticsSetting
}

export function recordUsage(toolSlug: string, eventType: 'opened' | 'action_completed', configuredApiBase: string) {
  if (!import.meta.client) return

  let sessionId = sessionStorage.getItem('bestone-usage-session')
  if (!sessionId) {
    sessionId = globalThis.crypto?.randomUUID?.() ?? ''
    if (sessionId) sessionStorage.setItem('bestone-usage-session', sessionId)
  }

  const width = window.innerWidth
  const deviceCategory = width < 768 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop'
  const apiBase = configuredApiBase.replace(/\/$/, '')
  const payload = {
    tool_slug: toolSlug,
    event_type: eventType,
    device_category: deviceCategory,
    ...(sessionId ? { session_id: sessionId } : {})
  }

  void isAnalyticsEnabled(apiBase).then(async enabled => {
    if (!enabled) return
    const response = await fetch(`${apiBase}/analytics/usage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    })
    if (!response.ok) console.warn(`Usage event was not recorded (HTTP ${response.status}).`)
  }).catch((error: unknown) => {
    console.warn('Usage event was not recorded.', error)
    analyticsSetting = null
  })
}

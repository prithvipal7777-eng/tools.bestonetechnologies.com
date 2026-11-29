<script setup lang="ts">
useHead({
  title: 'Privacy Policy',
  meta: [{ name: 'description', content: 'Privacy information for BestOne Developer Tools. Tool data is processed locally and never included in analytics.' }],
  link: [{ rel: 'canonical', href: 'https://tools.bestonetechnologies.com/privacy' }]
})
</script>

<template>
  <div class="container py-5">
    <div class="eyebrow mb-2">Your privacy</div>
    <h1 class="page-title mb-3">Privacy policy</h1>
    <article class="content-card p-4 p-lg-5" style="max-width:850px">
      <p><strong>Last updated: November 21, 2026</strong></p>
      <h2>Tool inputs</h2>
      <p>Our browser-based tools process the content you enter on your device. We do not send tool inputs or outputs — including JSON, JWTs, passwords, SQL, XML, and compared text — to our servers or include them in analytics.</p>
      <h2 class="mt-4">Limited operational data</h2>
      <p>The platform may record minimal usage events such as a tool identifier, event type, device category, country code when reliably available, pseudonymous session identifier, and event time. These events must not contain tool content, tokens, passwords, or query text.</p>
      <h2 class="mt-4">Browser storage</h2>
      <p>The site may store your display-theme preference in your browser. Admin authentication is restricted to the administration area and uses a temporary session token; public tools do not require an account.</p>
      <h2 class="mt-4">Advertising</h2>
      <p>We use Google AdSense to display ads. Google and its partners may use cookies or similar technologies to serve and measure ads, subject to your settings and applicable consent requirements. Learn more in <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">Google’s advertising privacy information</a>.</p>
      <h2 class="mt-4">Contact</h2>
      <p class="mb-0">For questions about this policy, visit our <NuxtLink to="/contact" class="arrow-link">contact page</NuxtLink>.</p>
    </article>
  </div>
</template>

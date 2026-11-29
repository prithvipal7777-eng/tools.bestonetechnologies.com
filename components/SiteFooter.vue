<template>
  <footer class="site-footer mt-5">
    <div class="container py-5">
      <div class="row g-4">
        <div class="col-md-5">
          <NuxtLink to="/" class="d-inline-flex align-items-center" aria-label="BestOne Technologies Developer Tools home">
            <span class="brand-name">BestOne <span class="text-secondary fw-normal">Tools</span></span>
          </NuxtLink>
          <p class="mt-3 mb-0" style="max-width:360px;line-height:1.7">Thoughtful, free developer utilities. Useful by design, private by default — your inputs stay in your browser.</p>
        </div>
        <div class="col-6 col-md-2">
          <div class="footer-heading">Explore</div>
          <NuxtLink class="footer-link" to="/tools">All tools</NuxtLink>
          <NuxtLink class="footer-link" to="/#popular-tools">Popular tools</NuxtLink>
        </div>
        <div class="col-6 col-md-2">
          <div class="footer-heading">BestOne</div>
          <NuxtLink class="footer-link" to="/about">About us</NuxtLink>
          <NuxtLink class="footer-link" to="/contact">Contact</NuxtLink>
        </div>
        <div class="col-6 col-md-3">
          <div class="footer-heading">Policies</div>
          <NuxtLink class="footer-link" to="/privacy">Privacy</NuxtLink>
          <NuxtLink class="footer-link" to="/terms">Terms of use</NuxtLink>
        </div>
      </div>
      <div class="d-flex flex-column flex-sm-row justify-content-between gap-2 border-top mt-4 pt-3">
        <span>© {{ new Date().getFullYear() }} BestOne Technologies. All rights reserved.</span>
        <span>Built for developers, everywhere.</span>
      </div>
      <AdSenseUnit slot="9615604290" />
    </div>
  </footer>
</template>

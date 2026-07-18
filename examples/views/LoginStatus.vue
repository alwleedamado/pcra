<template>
  <div class="login-status">
    <span v-if="session.isAuthenticated">Signed in as {{ session.userId }}</span>
    <span v-else>Not signed in</span>
  </div>
</template>

<script setup lang="ts">
import { reactive } from "vue";

// In a full app this would come from the injected auth module via props/provide.
const session = reactive({ userId: "demo-user", isAuthenticated: true });
</script>

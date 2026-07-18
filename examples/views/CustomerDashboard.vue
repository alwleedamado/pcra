<template>
  <section class="customer-dashboard">
    <h2>Customers</h2>
    <ul>
      <li v-for="c in customers" :key="c.id">{{ c.name }}</li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";

const customers = ref([
  { id: "c_1", name: "Alwaleed Trading Co." },
  { id: "c_2", name: "Riyadh Retail Group" },
]);
</script>

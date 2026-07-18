<template>
  <section class="orders-list">
    <h2>Orders</h2>
    <ul>
      <li v-for="o in orders" :key="o.id">#{{ o.id }} — ${{ o.total.toFixed(2) }}</li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";

const orders = ref([{ id: "o_1", total: 249.5 }]);
</script>

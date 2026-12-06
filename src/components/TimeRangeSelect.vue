<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TIME_RANGE_OPTIONS } from "@/constants/timeRanges";

withDefaults(
  defineProps<{
    modelValue: string;
    disabled?: boolean;
    triggerClass?: string;
    showLabel?: boolean;
  }>(),
  {
    disabled: false,
    triggerClass: "w-[180px]",
    showLabel: true
  }
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const { t } = useI18n();
const options = computed(() => TIME_RANGE_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) })));

const onValueChange = (value: string) => emit("update:modelValue", value);
</script>

<template>
  <Select :model-value="modelValue" :disabled="disabled" @update:model-value="onValueChange">
    <SelectTrigger :class="triggerClass">
      <SelectValue :placeholder="t('overview.selectPeriod')" />
    </SelectTrigger>
    <SelectContent class="max-h-64 sm:max-h-96">
      <SelectGroup>
        <SelectLabel v-if="showLabel">{{ t("cycle.time") }}</SelectLabel>
        <SelectItem v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</SelectItem>
      </SelectGroup>
    </SelectContent>
  </Select>
</template>

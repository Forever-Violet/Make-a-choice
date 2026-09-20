<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { MODES, getMode } from '../constants'

const props = defineProps({
  templates: { type: Array, required: true },
  currentId: { type: String, default: null },
  canCreate: { type: Boolean, default: true },
})

const emit = defineEmits(['select', 'rename', 'remove', 'set-mode', 'reorder', 'create'])

const dragIndex = ref(-1)
const overIndex = ref(-1)
const menuFor = ref(null)
const editingId = ref(null)
const draftName = ref('')
const nameInput = ref(null)

/* ---------------- 拖拽排序 ---------------- */

function onDragStart(index, event) {
  if (editingId.value) return
  dragIndex.value = index
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', String(index))
}

function onDragOver(index, event) {
  if (dragIndex.value < 0) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  overIndex.value = index
}

function onDrop(index, event) {
  event.preventDefault()
  const from = dragIndex.value
  resetDrag()
  if (from >= 0 && from !== index) emit('reorder', from, index)
}

function resetDrag() {
  dragIndex.value = -1
  overIndex.value = -1
}

/* ---------------- 重命名 ---------------- */

async function startRename(template) {
  if (editingId.value === template.id) return
  menuFor.value = null
  editingId.value = template.id
  draftName.value = template.name
  await nextTick()
  nameInput.value?.focus()
  nameInput.value?.select()
}

function commitRename() {
  const id = editingId.value
  const name = draftName.value.trim()
  editingId.value = null
  if (id && name) emit('rename', id, name)
}

function cancelRename() {
  editingId.value = null
}

/* ---------------- 默认模式菜单 ---------------- */

function toggleMenu(template, event) {
  event.stopPropagation()
  menuFor.value = menuFor.value === template.id ? null : template.id
}

function chooseMode(template, mode) {
  menuFor.value = null
  if (template.defaultMode !== mode) emit('set-mode', template.id, mode)
}

function closeMenu() {
  menuFor.value = null
}

function onDocumentPointerDown(event) {
  if (!menuFor.value) return
  if (!event.target.closest?.('.chip-mode-wrap')) closeMenu()
}

document.addEventListener('pointerdown', onDocumentPointerDown)
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocumentPointerDown))
</script>

<template>
  <div class="template-bar">
    <div class="template-track">
      <div
        v-for="(template, index) in templates"
        :key="template.id"
        class="chip"
        :class="{
          'is-active': template.id === currentId,
          'is-dragging': dragIndex === index,
          'is-over': overIndex === index && dragIndex !== index,
        }"
        :draggable="!editingId"
        :title="`${template.name} · 默认模式 ${getMode(template.defaultMode).label}（拖拽可排序，双击可改名）`"
        @click="emit('select', template.id)"
        @dblclick="startRename(template)"
        @dragstart="onDragStart(index, $event)"
        @dragover="onDragOver(index, $event)"
        @drop="onDrop(index, $event)"
        @dragend="resetDrag"
      >
        <input
          v-if="editingId === template.id"
          ref="nameInput"
          v-model="draftName"
          class="chip-input"
          maxlength="20"
          @click.stop
          @keyup.enter="commitRename"
          @keyup.escape="cancelRename"
          @blur="commitRename"
        />
        <template v-else>
          <span class="chip-name">{{ template.name }}</span>
          <span class="chip-count">{{ template.options.length }}</span>
        </template>

        <span class="chip-mode-wrap">
          <button
            class="chip-mode"
            :title="`默认模式：${getMode(template.defaultMode).label}`"
            @click="toggleMenu(template, $event)"
          >
            {{ getMode(template.defaultMode).icon }}
          </button>
          <Transition name="menu">
            <div v-if="menuFor === template.id" class="chip-menu">
              <button
                v-for="mode in MODES"
                :key="mode.key"
                class="chip-menu-item"
                :class="{ 'is-checked': template.defaultMode === mode.key }"
                @click.stop="chooseMode(template, mode.key)"
              >
                <span>{{ mode.icon }}</span>
                <span>{{ mode.label }}</span>
                <span v-if="template.defaultMode === mode.key" class="chip-menu-tick">✓</span>
              </button>
            </div>
          </Transition>
        </span>

        <button
          v-if="templates.length > 1"
          class="chip-remove"
          title="删除模板"
          @click.stop="emit('remove', template.id)"
        >
          ✕
        </button>
      </div>

      <button
        v-if="canCreate"
        class="chip chip-add"
        title="新建模板"
        @click="emit('create')"
      >
        <span>＋</span>
        <span class="chip-name">新建</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.template-bar {
  padding: 12px 18px 0;
}

.template-track {
  display: flex;
  align-items: center;
  gap: 7px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;
}

.template-track::-webkit-scrollbar {
  display: none;
}

.chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 7px 12px;
  border-radius: var(--r-pill);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c-text-2);
  background: var(--c-surface);
  border: 1.5px solid var(--c-border);
  cursor: grab;
  user-select: none;
  transition: all var(--dur) var(--ease-out);
}

.chip:hover:not(.is-active) {
  border-color: var(--c-primary);
  color: var(--c-text);
  transform: translateY(-1px);
  box-shadow: var(--shadow-sm);
}

.chip.is-active {
  background: var(--grad-primary);
  border-color: transparent;
  color: #fff;
  box-shadow: var(--shadow-glow);
  cursor: grab;
}

.chip.is-dragging {
  opacity: 0.45;
  transform: scale(0.96);
}

.chip.is-over {
  border-style: dashed;
  border-color: var(--c-primary);
  box-shadow: 0 0 0 4px var(--c-primary-soft);
}

.chip-name {
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chip-count {
  display: grid;
  place-items: center;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: var(--r-pill);
  font-size: 10px;
  font-weight: 700;
  background: var(--c-surface-3);
  color: var(--c-text-3);
}

.chip.is-active .chip-count {
  background: rgba(255, 255, 255, 0.26);
  color: #fff;
}

.chip-input {
  width: 108px;
  padding: 1px 6px;
  border-radius: var(--r-xs);
  border: 1.5px solid var(--c-primary);
  background: #fff;
  color: #0f172a;
  font-size: 12.5px;
  font-weight: 600;
  outline: none;
}

.chip-mode-wrap {
  position: relative;
  display: inline-flex;
}

.chip-mode {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  font-size: 12px;
  opacity: 0.6;
  transition: all var(--dur) var(--ease-out);
}

.chip-mode:hover {
  opacity: 1;
  background: rgba(148, 163, 184, 0.2);
}

.chip.is-active .chip-mode:hover {
  background: rgba(255, 255, 255, 0.28);
}

.chip-remove {
  display: grid;
  place-items: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  font-size: 10px;
  font-weight: 700;
  opacity: 0;
  color: var(--c-text-3);
  transition: all var(--dur) var(--ease-out);
}

.chip:hover .chip-remove {
  opacity: 0.75;
}

.chip-remove:hover {
  opacity: 1;
  background: var(--c-danger);
  color: #fff;
}

.chip-add {
  border-style: dashed;
  color: var(--c-text-3);
  cursor: pointer;
}

.chip-add:hover {
  border-color: var(--c-primary);
  color: var(--c-primary-ink);
  background: var(--c-primary-soft);
}

/* 默认模式下拉 */
.chip-menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 80;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 118px;
  padding: 5px;
  border-radius: var(--r-sm);
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  box-shadow: var(--shadow-lg);
}

.chip-menu-item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 9px;
  border-radius: var(--r-xs);
  font-size: 12px;
  font-weight: 500;
  color: var(--c-text-2);
  text-align: left;
  transition: all var(--dur-fast) var(--ease-out);
}

.chip-menu-item:hover {
  background: var(--c-primary-soft);
  color: var(--c-primary-ink);
}

.chip-menu-item.is-checked {
  color: var(--c-primary-ink);
  font-weight: 700;
}

.chip-menu-tick {
  margin-left: auto;
  font-size: 11px;
}

.menu-enter-active,
.menu-leave-active {
  transition: all var(--dur) var(--ease-out);
}

.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-6px) scale(0.96);
}
</style>

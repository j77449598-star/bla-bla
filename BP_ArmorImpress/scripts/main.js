import { GameMode, ItemStack, world, system } from "@minecraft/server";

const STARTER_KIT_PROPERTY = "armor_impress:starter_kit_granted";
const KIT_ITEMS = [
  "minecraft:leather_helmet",
  "minecraft:leather_chestplate",
  "minecraft:leather_leggings",
  "minecraft:leather_boots"
];

const ARMOR_SLOTS = [
  {
    item: "minecraft:leather_helmet",
    inventoryIndex: 0,
    property: "armor_impress:wearing_helmet",
    label: "capacete"
  },
  {
    item: "minecraft:leather_chestplate",
    inventoryIndex: 1,
    property: "armor_impress:wearing_chestplate",
    label: "peitoral"
  },
  {
    item: "minecraft:leather_leggings",
    inventoryIndex: 2,
    property: "armor_impress:wearing_leggings",
    label: "calças"
  },
  {
    item: "minecraft:leather_boots",
    inventoryIndex: 3,
    property: "armor_impress:wearing_boots",
    label: "botas"
  }
];

const warnedAboutSpace = new Set();

/** @param {import("@minecraft/server").Entity} entity */
function getContainer(entity) {
  const inventory = entity.getComponent("minecraft:inventory");
  return inventory?.container;
}

/** @param {import("@minecraft/server").Player} player @param {string} text */
function tell(player, text) {
  player.sendMessage(`§d[ARMOR IMPRESS] §f${text}`);
}

/** @param {import("@minecraft/server").Player} player */
function tryGiveStarterKit(player) {
  if (player.getGameMode() !== GameMode.Survival) return;
  if (player.getDynamicProperty(STARTER_KIT_PROPERTY) === true) return;

  const inventory = getContainer(player);
  if (!inventory) throw new Error("O inventário do jogador não está disponível.");

  const emptySlots = [];
  for (let slot = 0; slot < inventory.size && emptySlots.length < KIT_ITEMS.length; slot++) {
    if (!inventory.getItem(slot)) emptySlots.push(slot);
  }

  if (emptySlots.length < KIT_ITEMS.length) {
    if (!warnedAboutSpace.has(player.id)) {
      warnedAboutSpace.add(player.id);
      tell(player, "Libere quatro espaços no inventário para receber o conjunto inicial.");
    }
    return;
  }

  const kit = KIT_ITEMS.map((itemId) => new ItemStack(itemId, 1));
  player.setDynamicProperty(STARTER_KIT_PROPERTY, true);

  const filledSlots = [];
  try {
    for (let i = 0; i < kit.length; i++) {
      inventory.setItem(emptySlots[i], kit[i]);
      filledSlots.push(emptySlots[i]);
    }
  } catch (error) {
    for (const slot of filledSlots) inventory.setItem(slot, undefined);
    player.setDynamicProperty(STARTER_KIT_PROPERTY, undefined);
    throw error;
  }

  warnedAboutSpace.delete(player.id);
  tell(player, "Você recebeu uma vez um conjunto completo de armadura de couro.");
}

/** @param {import("@minecraft/server").Entity} mannequin @param {typeof ARMOR_SLOTS[number]} armorSlot @param {boolean} isWearing */
function updateArmorVisual(mannequin, armorSlot, isWearing) {
  mannequin.setProperty(armorSlot.property, isWearing);
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {import("@minecraft/server").Entity} mannequin
 * @param {import("@minecraft/server").Container} inventory
 * @param {number} selectedSlot
 * @param {import("@minecraft/server").ItemStack} held
 * @param {typeof ARMOR_SLOTS[number]} armorSlot
 * @param {import("@minecraft/server").Container} armorInventory
 */
function equipFromHand(player, mannequin, inventory, selectedSlot, held, armorSlot, armorInventory) {
  const previous = armorInventory.getItem(armorSlot.inventoryIndex);
  armorInventory.setItem(armorSlot.inventoryIndex, held.clone());

  try {
    inventory.setItem(selectedSlot, previous);
  } catch (error) {
    armorInventory.setItem(armorSlot.inventoryIndex, previous);
    throw error;
  }

  updateArmorVisual(mannequin, armorSlot, true);
  tell(player, `O ${armorSlot.label} foi equipado no manequim.`);
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {import("@minecraft/server").Entity} mannequin
 * @param {import("@minecraft/server").Container} inventory
 * @param {import("@minecraft/server").Container} armorInventory
 * @param {number} selectedSlot
 */
function removeFromMannequin(player, mannequin, inventory, armorInventory, selectedSlot) {
  for (const armorSlot of ARMOR_SLOTS) {
    const stored = armorInventory.getItem(armorSlot.inventoryIndex);
    if (!stored) continue;

    armorInventory.setItem(armorSlot.inventoryIndex, undefined);
    try {
      inventory.setItem(selectedSlot, stored);
    } catch (error) {
      armorInventory.setItem(armorSlot.inventoryIndex, stored);
      throw error;
    }

    updateArmorVisual(mannequin, armorSlot, false);
    tell(player, `O ${armorSlot.label} voltou para sua mão.`);
    return;
  }

  tell(player, "Este manequim ainda não está usando armadura.");
}

world.afterEvents.playerInteractWithEntity.subscribe((event) => {
  const mannequin = event.target;
  if (mannequin.typeId !== "armor_impress:mannequin") return;

  const player = event.player;
  try {
    const inventory = getContainer(player);
    const armorInventory = getContainer(mannequin);
    if (!inventory || !armorInventory) {
      tell(player, "Não foi possível acessar um dos inventários.");
      return;
    }

    const selectedSlot = player.selectedSlotIndex;
    const held = inventory.getItem(selectedSlot);
    if (!held) {
      removeFromMannequin(player, mannequin, inventory, armorInventory, selectedSlot);
      return;
    }

    const armorSlot = ARMOR_SLOTS.find((slot) => slot.item === held.typeId);
    if (!armorSlot) return;

    equipFromHand(player, mannequin, inventory, selectedSlot, held, armorSlot, armorInventory);
  } catch (error) {
    console.error(`[ARMOR IMPRESS] Falha ao interagir com o manequim: ${error}`);
    tell(player, "Não foi possível concluir a troca. Nenhuma peça foi descartada.");
  }
});

world.afterEvents.playerSpawn.subscribe((event) => {
  if (event.initialSpawn) {
    system.runTimeout(() => {
      try {
        tryGiveStarterKit(event.player);
      } catch (error) {
        console.error(`[ARMOR IMPRESS] Falha ao entregar o conjunto inicial: ${error}`);
      }
    }, 1);
  }
});

system.runInterval(() => {
  for (const player of world.getPlayers()) {
    try {
      tryGiveStarterKit(player);
    } catch (error) {
      console.error(`[ARMOR IMPRESS] Falha ao entregar o conjunto inicial: ${error}`);
    }
  }
}, 40);

world.afterEvents.playerLeave.subscribe((event) => {
  warnedAboutSpace.delete(event.playerId);
});

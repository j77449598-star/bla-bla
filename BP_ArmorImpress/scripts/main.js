import { GameMode, ItemStack, world, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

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

const COLORS = [
  { name: "Branco", rgb: { red: 0.96, green: 0.96, blue: 0.92 } },
  { name: "Preto", rgb: { red: 0.12, green: 0.10, blue: 0.13 } },
  { name: "Cinza", rgb: { red: 0.42, green: 0.45, blue: 0.48 } },
  { name: "Vermelho", rgb: { red: 0.78, green: 0.12, blue: 0.16 } },
  { name: "Rosa", rgb: { red: 0.91, green: 0.38, blue: 0.57 } },
  { name: "Roxo", rgb: { red: 0.45, green: 0.18, blue: 0.68 } },
  { name: "Azul", rgb: { red: 0.16, green: 0.31, blue: 0.78 } },
  { name: "Ciano", rgb: { red: 0.15, green: 0.72, blue: 0.79 } },
  { name: "Verde", rgb: { red: 0.22, green: 0.55, blue: 0.25 } },
  { name: "Lima", rgb: { red: 0.55, green: 0.77, blue: 0.18 } },
  { name: "Amarelo", rgb: { red: 0.94, green: 0.78, blue: 0.18 } },
  { name: "Laranja", rgb: { red: 0.90, green: 0.43, blue: 0.13 } },
  { name: "Marrom", rgb: { red: 0.43, green: 0.25, blue: 0.14 } },
  { name: "Dourado", rgb: { red: 0.78, green: 0.59, blue: 0.23 } },
  { name: "Prata", rgb: { red: 0.69, green: 0.72, blue: 0.75 } },
  { name: "Magenta", rgb: { red: 0.75, green: 0.16, blue: 0.59 } }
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

/**
 * @param {import("@minecraft/server").Entity} mannequin
 * @param {typeof ARMOR_SLOTS[number]} armorSlot
 * @param {boolean} isWearing
 * @param {import("@minecraft/server").ItemStack | undefined} item
 */
function updateArmorVisual(mannequin, armorSlot, isWearing, item) {
  mannequin.setProperty(armorSlot.property, isWearing);
  if (!item) return;

  const dyeable = item.getComponent("minecraft:dyeable");
  const color = dyeable?.color ?? dyeable?.defaultColor;
  if (!color) return;

  const prefix = armorSlot.property.replace("armor_impress:wearing_", "armor_impress:") + "_";
  mannequin.setProperty(`${prefix}red`, color.red);
  mannequin.setProperty(`${prefix}green`, color.green);
  mannequin.setProperty(`${prefix}blue`, color.blue);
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

  updateArmorVisual(mannequin, armorSlot, true, held);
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
  if (inventory.getItem(selectedSlot)) {
    tell(player, "Selecione um slot vazio na mão antes de retirar uma peça.");
    return;
  }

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

    updateArmorVisual(mannequin, armorSlot, false, undefined);
    tell(player, `O ${armorSlot.label} voltou para sua mão.`);
    return;
  }

  tell(player, "Este manequim ainda não está usando armadura.");
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {import("@minecraft/server").Entity} mannequin
 * @param {import("@minecraft/server").Container} armorInventory
 */
async function showEditor(player, mannequin, armorInventory) {
  const form = new ActionFormData()
    .title("§dARMOR IMPRESS")
    .body("Escolha uma peça de couro para personalizar. As alterações também aparecem no manequim.")
    .button(`Capacete ${armorInventory.getItem(0) ? "§a(equipado)" : "§7(vazio)"}`)
    .button(`Peitoral ${armorInventory.getItem(1) ? "§a(equipado)" : "§7(vazio)"}`)
    .button(`Calças ${armorInventory.getItem(2) ? "§a(equipado)" : "§7(vazio)"}`)
    .button(`Botas ${armorInventory.getItem(3) ? "§a(equipadas)" : "§7(vazias)"}`)
    .button("Retirar uma peça")
    .button("Fechar");

  const response = await form.show(player);
  if (response.canceled || response.selection === 5) return;

  if (response.selection === 4) {
    const inventory = getContainer(player);
    if (!inventory) throw new Error("O inventário do jogador não está disponível.");
    removeFromMannequin(player, mannequin, inventory, armorInventory, player.selectedSlotIndex);
    return;
  }

  const armorSlot = ARMOR_SLOTS[response.selection];
  if (armorSlot) await showColorPicker(player, mannequin, armorInventory, armorSlot);
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {import("@minecraft/server").Entity} mannequin
 * @param {import("@minecraft/server").Container} armorInventory
 * @param {typeof ARMOR_SLOTS[number]} armorSlot
 */
async function showColorPicker(player, mannequin, armorInventory, armorSlot) {
  const item = armorInventory.getItem(armorSlot.inventoryIndex);
  if (!item) {
    tell(player, `Equipe primeiro o ${armorSlot.label} segurando-o e tocando no manequim.`);
    return;
  }

  const dyeable = item.getComponent("minecraft:dyeable");
  if (!dyeable) {
    tell(player, "Esta peça não aceita tingimento.");
    return;
  }

  const form = new ActionFormData()
    .title(`§dCOR: ${armorSlot.label.toUpperCase()}`)
    .body("Escolha uma cor para a peça:");
  for (const color of COLORS) form.button(color.name);
  form.button("« Voltar");

  const response = await form.show(player);
  if (response.canceled) return;
  if (response.selection === COLORS.length) {
    await showEditor(player, mannequin, armorInventory);
    return;
  }

  const color = COLORS[response.selection];
  if (!color) return;

  dyeable.color = color.rgb;
  armorInventory.setItem(armorSlot.inventoryIndex, item);
  updateArmorVisual(mannequin, armorSlot, true, item);
  tell(player, `${armorSlot.label} tingido de ${color.name}.`);
  await showEditor(player, mannequin, armorInventory);
}

world.afterEvents.playerInteractWithEntity.subscribe((event) => {
  const mannequin = event.target;
  if (mannequin.typeId !== "armor_impress:mannequin") return;

  const player = event.player;
  system.run(() => {
    try {
      const inventory = getContainer(player);
      const armorInventory = getContainer(mannequin);
      if (!inventory || !armorInventory) {
        tell(player, "Não foi possível acessar um dos inventários.");
        return;
      }

      const selectedSlot = player.selectedSlotIndex;
      const held = inventory.getItem(selectedSlot);
      const armorSlot = held && ARMOR_SLOTS.find((slot) => slot.item === held.typeId);
      if (!held || !armorSlot) {
        showEditor(player, mannequin, armorInventory).catch((error) => {
          console.error(`[ARMOR IMPRESS] Falha ao abrir o editor: ${error}`);
          tell(player, "Não foi possível abrir o editor.");
        });
        return;
      }

      equipFromHand(player, mannequin, inventory, selectedSlot, held, armorSlot, armorInventory);
    } catch (error) {
      console.error(`[ARMOR IMPRESS] Falha ao interagir com o manequim: ${error}`);
      tell(player, "Não foi possível concluir a troca. Nenhuma peça foi descartada.");
    }
  });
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

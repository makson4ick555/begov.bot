import {
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags
} from 'discord.js';
import { getGuildConfig, updateGuildConfig } from '../utils/configManager.js';
import { sendLog } from '../utils/logger.js';

export const FAMILY_RANKS = [
  { key: 'rank_1', label: '1 | Test' },
  { key: 'rank_2', label: '2 | Begov' },
  { key: 'rank_3', label: '3 | Main' },
  { key: 'rank_4', label: '4 | Main+' },
  { key: 'rank_5', label: '5 | Recruit' },
  { key: 'rank_6', label: '6 | Senior' },
  { key: 'rank_7', label: '7 | Dep.High' },
  { key: 'rank_8', label: '8 | Dep. Curator' },
  { key: 'rank_9', label: '9 | Curator' },
  { key: 'rank_10', label: '10 | Coller' },
  { key: 'rank_11', label: '11 | Assistant Leader' },
  { key: 'rank_12', label: '12 | Advisor Leader' },
  { key: 'rank_13', label: '13 | Dep leader' },
  { key: 'rank_leader', label: 'Leader' }
];

const BRANCHED_RANKS = [
  { key: 'r6', label: '6 | Senior (Ветки: High ... Discipline)' },
  { key: 'r7', label: '7 | Dep.High (Ветки: Senior ... Discipline)' },
  { key: 'r8', label: '8 | Dep. Curator (Ветки: Senior ... Discipline)' },
  { key: 'r9', label: '9 | Curator (Ветки: Senior ... Discipline)' }
];

const BRANCH_NAMES = [
  { key: 'high_senior', label: 'High / Senior' },
  { key: 'recruit', label: 'Recruit' },
  { key: 'main', label: 'Main' },
  { key: 'begov', label: 'Begov' },
  { key: 'test', label: 'Test' },
  { key: 'rp', label: 'Rp' },
  { key: 'capt', label: 'Capt' },
  { key: 'sclad', label: 'Sclad' },
  { key: 'discipline', label: 'Discipline' }
];

export const SYSTEM_ROLES = [
  { key: 'guest_role', label: '👤 Гость (при входе)' },
  { key: 'dir_capt', label: '⚔️ Направление: Capt' },
  { key: 'dir_rp', label: '🎭 Направление: RP' },
  { key: 'dept_recruit', label: '📢 Отдел: Recruiting' },
  { key: 'dept_sclad', label: '📦 Отдел: Sclad' },
  { key: 'dept_discipline', label: '⚖️ Отдел: Discipline' },
  { key: 'tier_1', label: '🏆 Статус: Tier 1' },
  { key: 'tier_2', label: '🏆 Статус: Tier 2' },
  { key: 'tier_3', label: '🏆 Статус: Tier 3' },
  { key: 'media_status', label: '🎬 Статус: Media' },
  { key: 'vacation_role', label: '🏖 Статус: Отпуск' },
  { key: 'warn_1', label: '⚠️ Варн 1/3' },
  { key: 'warn_2', label: '⚠️ Варн 2/3' },
  { key: 'warn_3', label: '🚫 Варн 3/3' }
];

export const PERMISSION_ACTIONS = [
  { key: 'perm_family_apps', label: '📩 Проверять заявки в семью и проводить обзвоны' },
  { key: 'perm_points_check', label: '⭐ Проверять отчёты на баллы' },
  { key: 'perm_rankup_check', label: '📈 Проверять отчёты на повышение (младший состав)' },
  { key: 'perm_leader_staff', label: '👑 Проверять заявки на Senior (6+) и старший состав' },
  { key: 'perm_create_events', label: '📣 Создавать сборы (Capt / МП / ВЗХ)' },
  { key: 'perm_buyout_check', label: '📦 Проверять скупку и подтверждать выплаты' },
  { key: 'perm_warn_manage', label: '⚠️ Выдавать, отрабатывать и обжаловать варны' },
  { key: 'perm_giveaway', label: '🎁 Запускать розыгрыши' },
  { key: 'perm_view_portfolios', label: '📁 Видеть личные портфели участников' },
  { key: 'perm_admin_access', label: '🛠 Доступ к админ-панели бота' }
];

export async function handleRolesManager(interaction) {
  const { customId, guild, user } = interaction;

  if (interaction.isButton() && customId === 'adm_roles') {
    const embed = new EmbedBuilder()
      .setTitle('🎭 Центр управления ролями, рангами и доступами')
      .setDescription(
        '• ➕ **Создать роль** — мгновенное создание роли на сервере.\n' +
        '• 🎖 **Ранги (1–13)** — привязка основных рангов.\n' +
        '• 🌿 **Ветки 6–9 рангов** — привязка ролей отделов (`Senior Capt`, `Curator Main` и т.д.).\n' +
        '• 🏷 **Отделы и статусы** — Capt, RP, Tier 1–3, Media, Варны, Отпуск, Гость.\n' +
        '• 🛡️ **Настроить права** — выбери действие и назначь роли, которые могут его выполнять.'
      )
      .setColor('#5865F2');

    const row1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('rm_create_role').setLabel('Создать роль').setEmoji('➕').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('rm_bind_ranks').setLabel('Ранги (1–13)').setEmoji('🎖').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('rm_bind_branches').setLabel('Ветки 6–9 рангов').setEmoji('🌿').setStyle(ButtonStyle.Primary)
    );

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('rm_bind_system').setLabel('Отделы и статусы').setEmoji('🏷').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('rm_permissions').setLabel('Настроить права').setEmoji('🛡️').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('rm_overview').setLabel('Обзор настроек').setEmoji('📋').setStyle(ButtonStyle.Secondary)
    );

    return interaction.reply({ embeds: [embed], components: [row1, row2], flags: MessageFlags.Ephemeral });
  }

  if (interaction.isButton() && customId === 'rm_create_role') {
    const modal = new ModalBuilder().setCustomId('rm_modal_create_role').setTitle('Создание новой роли');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('role_name').setLabel('Название роли').setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('role_color').setLabel('Цвет HEX (#5865F2)').setStyle(TextInputStyle.Short).setValue('#5865F2').setRequired(false)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('role_hoist').setLabel('Отдельно в списке? (да / нет)').setStyle(TextInputStyle.Short).setValue('да').setRequired(true))
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && customId === 'rm_modal_create_role') {
    const name = interaction.fields.getTextInputValue('role_name');
    const color = interaction.fields.getTextInputValue('role_color') || '#5865F2';
    const hoist = ['да', 'yes', '1'].includes(interaction.fields.getTextInputValue('role_hoist').toLowerCase().trim());

    try {
      const createdRole = await guild.roles.create({ name, color, hoist, reason: `Админ-панель (${user.tag})` });
      await sendLog(guild, 'admin_panel', {
        title: '➕ Создана новая роль',
        color: '#57F287',
        user,
        fields: [{ name: 'Роль', value: `${createdRole} (\`${createdRole.id}\`)`, inline: true }]
      });
      return interaction.reply({ content: `✅ Роль ${createdRole} создана!`, flags: MessageFlags.Ephemeral });
    } catch {
      return interaction.reply({ content: '❌ Ошибка создания роли. Проверь права бота и HEX-цвет.', flags: MessageFlags.Ephemeral });
    }
  }

  if (interaction.isButton() && customId === 'rm_bind_ranks') {
    const config = await getGuildConfig(guild.id);
    const options = FAMILY_RANKS.map((r) => ({
      label: r.label,
      description: config?.roles?.[r.key] ? `ID: ${config.roles[r.key]}` : 'Не настроено',
      value: r.key,
      emoji: config?.roles?.[r.key] ? '🟢' : '⚪'
    }));
    const menu = new StringSelectMenuBuilder().setCustomId('rm_select_slot:rank').setPlaceholder('Выбери ранг...').addOptions(options);
    return interaction.update({ embeds: [], content: '🎖 **Выбери основной ранг (1–13):**', components: [new ActionRowBuilder().addComponents(menu)] });
  }

  if (interaction.isButton() && customId === 'rm_bind_branches') {
    const menu = new StringSelectMenuBuilder().setCustomId('rm_branch_pick_rank').setPlaceholder('Выбери ранг (6, 7, 8 или 9)...').addOptions(BRANCHED_RANKS);
    return interaction.update({ embeds: [], content: '🌿 **Шаг 1/2:** Выбери ранг для настройки веток:', components: [new ActionRowBuilder().addComponents(menu)] });
  }

  if (interaction.isStringSelectMenu() && customId === 'rm_branch_pick_rank') {
    const rPrefix = interaction.values[0];
    const config = await getGuildConfig(guild.id);
    const options = BRANCH_NAMES.map((b) => {
      const fullKey = `branch_${rPrefix}_${b.key}`;
      return {
        label: `Отдел: ${b.label}`,
        description: config?.roles?.[fullKey] ? `ID: ${config.roles[fullKey]}` : 'Не настроено',
        value: fullKey,
        emoji: config?.roles?.[fullKey] ? '🟢' : '⚪'
      };
    });
    const menu = new StringSelectMenuBuilder().setCustomId('rm_select_slot:branch').setPlaceholder('Выбери ветку...').addOptions(options);
    return interaction.update({ content: `🌿 **Шаг 2/2 (${rPrefix.toUpperCase()}):** Выбери ветку:`, components: [new ActionRowBuilder().addComponents(menu)] });
  }

  if (interaction.isButton() && customId === 'rm_bind_system') {
    const config = await getGuildConfig(guild.id);
    const options = SYSTEM_ROLES.map((r) => ({
      label: r.label,
      description: config?.roles?.[r.key] ? `ID: ${config.roles[r.key]}` : 'Не настроено',
      value: r.key,
      emoji: config?.roles?.[r.key] ? '🟢' : '⚪'
    }));
    const menu = new StringSelectMenuBuilder().setCustomId('rm_select_slot:sys').setPlaceholder('Выбери отдел или статус...').addOptions(options);
    return interaction.update({ embeds: [], content: '🏷 **Выбери отдел или статус:**', components: [new ActionRowBuilder().addComponents(menu)] });
  }

  if (interaction.isStringSelectMenu() && customId.startsWith('rm_select_slot:')) {
    const slotKey = interaction.values[0];
    const picker = new RoleSelectMenuBuilder().setCustomId(`rm_save_single_role:${slotKey}`).setPlaceholder('Выбери роль...');
    return interaction.update({ content: `👇 Выбери роль Discord для \`${slotKey}\`:`, components: [new ActionRowBuilder().addComponents(picker)] });
  }

  if (interaction.isRoleSelectMenu() && customId.startsWith('rm_save_single_role:')) {
        const slotKey = customId.split(':')[1];
    const roleId = interaction.values[0];
    await updateGuildConfig(guild.id, 'roles', slotKey, roleId);
    return interaction.update({ content: `✅ Сохранено: \`${slotKey}\` -> <@&${roleId}>!`, components: [] });
  }

  if (interaction.isButton() && customId === 'rm_permissions') {
    const config = await getGuildConfig(guild.id);
    const options = PERMISSION_ACTIONS.map((p) => {
      const assigned = Array.isArray(config?.roles?.[p.key]) ? config.roles[p.key] : [];
      return {
        label: p.label,
        description: assigned.length ? `Ролей: ${assigned.length} шт.` : 'Не назначено',
        value: p.key,
        emoji: assigned.length ? '🟢' : '⚪'
      };
    });
    const menu = new StringSelectMenuBuilder().setCustomId('rm_select_perm_action').setPlaceholder('Выбери действие...').addOptions(options);
    return interaction.update({ embeds: [], content: '🛡️ **Матрица прав:** выбери действие:', components: [new ActionRowBuilder().addComponents(menu)] });
  }

  if (interaction.isStringSelectMenu() && customId === 'rm_select_perm_action') {
    const permKey = interaction.values[0];
    const permObj = PERMISSION_ACTIONS.find((p) => p.key === permKey);
    const rolePicker = new RoleSelectMenuBuilder().setCustomId(`rm_save_perm_roles:${permKey}`).setPlaceholder('Выбери роли...').setMinValues(1).setMaxValues(10);
    return interaction.update({ content: `🛡️ **Право:** ${permObj?.label || permKey}\n👇 Выбери роли:`, components: [new ActionRowBuilder().addComponents(rolePicker)] });
  }

  if (interaction.isRoleSelectMenu() && customId.startsWith('rm_save_perm_roles:')) {
    const permKey = customId.split(':')[1];
    const selectedRoleIds = interaction.values;
    const permObj = PERMISSION_ACTIONS.find((p) => p.key === permKey);
    await updateGuildConfig(guild.id, 'roles', permKey, selectedRoleIds);
    return interaction.update({ content: `✅ Права для **${permObj?.label || permKey}** обновлены: ${selectedRoleIds.map((id) => `<@&${id}>`).join(', ')}`, components: [] });
  }

  if (interaction.isButton() && customId === 'rm_overview') {
    const config = await getGuildConfig(guild.id);
    const r = config?.roles || {};
    const ranksText = FAMILY_RANKS.map((item) => `• ${item.label}: ${r[item.key] ? `<@&${r[item.key]}>` : '—'}`).join('\n');
    const permsText = PERMISSION_ACTIONS.map((item) => {
      const list = Array.isArray(r[item.key]) && r[item.key].length ? r[item.key].map((id) => `<@&${id}>`).join(', ') : '—';
      return `• **${item.label}**: ${list}`;
    }).join('\n');
    const embed = new EmbedBuilder()
      .setTitle('📋 Сводка ролей, рангов и прав доступа')
      .addFields(
        { name: '🎖 Иерархия рангов', value: ranksText.slice(0, 1024), inline: false },
        { name: '🛡️ Назначенные права', value: permsText.slice(0, 1024), inline: false }
      )
      .setColor('#5865F2');
    return interaction.update({ content: null, embeds: [embed], components: [] });
  }
}

export async function hasPermission(member, permKey) {
  if (!member) return false;
  if (member.permissions.has('Administrator')) return true;
  const config = await getGuildConfig(member.guild.id);
  const allowedRoles = config?.roles?.[permKey];
  if (!Array.isArray(allowedRoles) || !allowedRoles.length) return false;
  return member.roles.cache.some((role) => allowedRoles.includes(role.id));
}

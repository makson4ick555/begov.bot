import {
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  UserSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  AttachmentBuilder,
  MessageFlags
} from 'discord.js';
import { supabase } from '../config/supabase.js';
import { getGuildConfig, updateGuildConfig, getPanelConfig, updatePanelConfig } from '../utils/configManager.js';
import { sendLog } from '../utils/logger.js';

export const RANK_APPS_LIST = [
  { key: 'rank_3_main', label: '3 | Main', hasBranch: false },
  { key: 'rank_4_main_plus', label: '4 | Main+', hasBranch: false },
  { key: 'rank_5_recruit', label: '5 | Recruit', hasBranch: false },
  { key: 'rank_6_senior', label: '6 | Senior (Выбор отдела)', hasBranch: true },
  { key: 'rank_7_dephigh', label: '7 | Dep.High (Выбор отдела)', hasBranch: true },
  { key: 'rank_8_depcur', label: '8 | Dep. Curator (Выбор отдела)', hasBranch: true },
  { key: 'rank_9_curator', label: '9 | Curator (Выбор отдела)', hasBranch: true },
  { key: 'rank_10_coller', label: '10 | Coller', hasBranch: false },
  { key: 'rank_11_assistant', label: '11 | Assistant Leader', hasBranch: false },
  { key: 'rank_12_advisor', label: '12 | Advisor Leader', hasBranch: false }
];

export const DEPT_BRANCHES = [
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

const CHANNEL_SLOTS = {
  main: [
    { label: '👋 Канал Welcome (куда приходят новички)', description: 'Бот пишет сюда приветствие с меню навигации', value: 'channels:welcome' },
    { label: '📩 Канал подачи заявок в семью', description: 'Где висят кнопки Capt / RP', value: 'channels:family_apply' },
    { label: '📋 Канал итогов заявок', description: 'Публичный канал: кого приняли / отклонили', value: 'channels:apply_results' },
    { label: '📕 Канал с правилами семьи', description: 'Ссылка на него идёт в меню приветствия', value: 'channels:family_rules' },
    { label: '🎯 Канал проверки заявок (для рекрутов)', description: 'Сюда падают анкеты с кнопками Обзвон / Принять', value: 'channels:recruit_apps' },
    { label: '📁 Категория для чатов обзвона', description: 'Папка, где создаются временные чаты с кандидатами', value: 'categories:interview_cat' },
    { label: '📁 Категория портфелей: Test', description: 'Папка для личных портфелей новичков Test', value: 'categories:port_test' },
    { label: '📁 Категория портфелей: Begov / Main', description: 'Папка для портфелей основного состава', value: 'categories:port_main' },
    { label: '📁 Категория портфелей: Tier 1–3', description: 'Папка для портфелей Tier-состава', value: 'categories:port_tier' },
    { label: '📢 Канал объявления сборов (Capt / МП)', description: 'Сюда бот постит сборы с тегом @everyone', value: 'channels:events_pub' },
    { label: '💰 Канал запросов на выплату (Sclad)', description: 'Сюда падают одобренные скупки с кнопкой Выплачено', value: 'channels:payout_req' },
    { label: '💡 Канал предложений по улучшению', description: 'Сюда бот постит идеи с реакциями 👍 👎', value: 'channels:suggestions' },
    { label: '❓ Канал вопросов к лидеру', description: 'Закрытый канал стаффа для ответов игрокам в ЛС', value: 'channels:leader_questions' }
  ],
  logs: [
    { label: '🛠 Лог: Админ-панель', description: 'Все изменения настроек, ролей и панелей', value: 'channels:admin_panel' },
    { label: '🚪 Лог: Заходы и выходы', description: 'Кто зашёл на сервер и кто вышел', value: 'channels:join_leave' },
    { label: '📝 Лог: Заявки в семью', description: 'Подача и отклонение заявок в семью', value: 'channels:family_apps' },
    { label: '✅ Лог: Принятие в семью', description: 'Кого приняли и какой рекрут это сделал', value: 'channels:family_accept' },
    { label: '👢 Лог: Исключения из семьи', description: 'Кого кикнули из семьи и за что', value: 'channels:family_kick' },
    { label: '⭐ Лог и проверка: Баллы', description: 'Сюда падают отчёты на баллы для проверки', value: 'channels:points' },
    { label: '📈 Лог и проверка: Отчёты на повышение', description: 'Сюда падают отчёты на повышение и заявки на ранги', value: 'channels:rank_reports' },
    { label: '🎖 Лог: Повышения и смена рангов', description: 'История всех повышений и одобрений на должности', value: 'channels:rank_changes' },
    { label: '🛒 Лог: Магазин семьи', description: 'Кто и что купил за баллы', value: 'channels:shop' },
    { label: '🎁 Лог: Розыгрыши', description: 'Запуск и победители розыгрышей', value: 'channels:giveaway' },
    { label: '📦 Лог и проверка: Скупки', description: 'Сюда падают отчёты на скупку для отдела Sclad', value: 'channels:buyouts' },
    { label: '💵 Лог: Выплаты и премии', description: 'История всех подтверждённых выплат денег', value: 'channels:payouts' },
    { label: '⚠️ Лог: Выдача варнов', description: 'Кому выдали выговор (1/3, 2/3, 3/3)', value: 'channels:warn_give' },
    { label: '🛡 Лог и проверка: Отработка варнов', description: 'Заявки на отработку и обжалование выговоров', value: 'channels:warn_work' },
    { label: '🏖 Лог: АФК и Отпуск', description: 'Кто ушёл в АФК, взял отпуск или вернулся в строй', value: 'channels:afk_vac' },
    { label: '📣 Лог: Сборы и запросы откатов', description: 'История создания сборов и запросов откатов', value: 'channels:events_log' },
    { label: '👮 Лог: Действия стаффа', description: 'Муты, портфели, чёрный список и модерация', value: 'channels:staff_actions' }
  ]
};

const PANELS_LIST = [
  { label: '👋 Приветствие новичков (Welcome)', description: 'Авто-сообщение при входе с меню навигации', value: 'welcome_panel' },
  { label: '📩 Подача заявки в семью (Capt / RP)', description: 'Ставить в канал #заявка-в-семью', value: 'family_apply_panel' },
  { label: '📕 Правила семьи и сервера', description: 'Ставить в канал #правила', value: 'rules_panel' },
  { label: '📌 Требования для вступления', description: 'Ставить в канал #требования-заявок', value: 'req_panel' },
  { label: '📁 Создание личного портфеля', description: 'Ставить в канал #создать-портфель (кнопки Test/Main/Tier)', value: 'portfolio_panel' },
  { label: '⭐ Отчёт на получение баллов', description: 'Ставить в канал #отчёт-на-баллы', value: 'points_panel' },
  { label: '📈 Отчёт на повышение ранга', description: 'Ставить в канал #отчёт-на-повышение', value: 'rankup_panel' },
  { label: '🎖 Заявки на ранг / отдел (3–12)', description: 'Ставить в канал #заявки-на-ранг', value: 'roleapp_panel' },
  { label: '⚠️ Информация о системе выговоров', description: 'Ставить в канал #система-варнов (без кнопок)', value: 'warn_info_panel' },
  { label: '🛡 Отработка или обжалование варна', description: 'Ставить в канал #отработка-варна', value: 'warn_work_panel' },
  { label: '🛒 Магазин семьи за баллы', description: 'Ставить в канал #магазин-семьи', value: 'shop_panel' },
  { label: '📦 Сдача отчёта на скупку', description: 'Ставить в канал #скупка', value: 'buyout_panel' },
  { label: '🏖 Оформление АФК и Отпуска', description: 'Ставить в канал #афк-отпуск', value: 'afk_panel' },
  { label: '💡 Предложения и Вопросы лидеру', description: 'Ставить в канал #предложения-и-вопросы', value: 'suggest_panel' },
  { label: '📣 Панель создания сборов (Стафф)', description: 'Ставить в закрытый канал коллер-стаффа #создать-сбор', value: 'event_create_panel' }
];


export async function handleAdminInteraction(interaction) {
  const { customId, guild, user } = interaction;

  // ================= УПРАВЛЕНИЕ НАБОРОМ (СЕМЬЯ: CAPT/RP И ЗАЯВКИ НА РАНГ 3-12) =================
  if (interaction.isButton() && customId === 'adm_recruit_control') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('adm_rec_sub:family').setLabel('Набор в семью (Capt / RP)').setEmoji('📩').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('adm_rec_sub:ranks').setLabel('Заявки на ранг (3–12)').setEmoji('🎖').setStyle(ButtonStyle.Secondary)
    );
    return interaction.reply({
      content: '📋 **Управление набором:** выбери раздел для настройки открытых/закрытых направлений:',
      components: [row],
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.isButton() && (customId === 'adm_rec_sub:family' || customId.startsWith('adm_toggle_dir:'))) {
    let config = await getGuildConfig(guild.id);
    if (customId.startsWith('adm_toggle_dir:')) {
      const dir = customId.split(':')[1];
      const key = dir === 'capt' ? 'status_capt_open' : 'status_rp_open';
      const nextVal = config?.roles?.[key] === 'closed' ? 'open' : 'closed';
      config = await updateGuildConfig(guild.id, 'roles', key, nextVal);

      const bindData = config?.channels?.['panel_bind_family_apply_panel'];
      if (bindData) {
        const [chId, msgId] = bindData.split(':');
        const ch = await guild.channels.fetch(chId).catch(() => null);
        const msg = ch ? await ch.messages.fetch(msgId).catch(() => null) : null;
        if (msg) {
          await msg.edit({
            embeds: [await buildPanelEmbed(guild.id, 'family_apply_panel')],
            components: await buildPanelComponents(guild.id, 'family_apply_panel')
          }).catch(() => null);
        }
      }
      await sendLog(guild, 'admin_panel', {
        title: `📩 Изменён статус набора (${dir.toUpperCase()})`,
        color: nextVal === 'open' ? '#57F287' : '#ED4245',
        user,
        fields: [{ name: 'Статус', value: nextVal === 'open' ? '🟢 ОТКРЫТ' : '🔴 ЗАКРЫТ', inline: true }]
      });
    }

    const captOpen = config?.roles?.status_capt_open !== 'closed';
    const rpOpen = config?.roles?.status_rp_open !== 'closed';
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('adm_toggle_dir:capt').setLabel(captOpen ? 'Capt: ОТКРЫТ' : 'Capt: ЗАКРЫТ').setEmoji(captOpen ? '🟢' : '🔴').setStyle(captOpen ? ButtonStyle.Success : ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('adm_toggle_dir:rp').setLabel(rpOpen ? 'RP: ОТКРЫТ' : 'RP: ЗАКРЫТ').setEmoji(rpOpen ? '🟢' : '🔴').setStyle(rpOpen ? ButtonStyle.Success : ButtonStyle.Danger)
    );
    return interaction.update({
      content: `📩 **Управление набором в семью:**\n• ⚔️ **Capt:** ${captOpen ? '🟢 Открыт' : '🔴 Закрыт'}\n• 🎭 **RP:** ${rpOpen ? '🟢 Открыт' : '🔴 Закрыт'}`,
      components: [row]
    });
  }

  if (interaction.isButton() && customId === 'adm_rec_sub:ranks') {
    const config = await getGuildConfig(guild.id);
    const closedRanks = Array.isArray(config?.roles?.closed_ranks) ? config.roles.closed_ranks : [];
    const options = RANK_APPS_LIST.map((r) => {
      const isClosed = closedRanks.includes(r.key);
      return { label: r.label, description: isClosed ? 'ЗАКРЫТО (нажми, чтобы открыть)' : 'ОТКРЫТО (нажми, чтобы закрыть)', value: r.key, emoji: isClosed ? '🔴' : '🟢' };
    });
    const menu = new StringSelectMenuBuilder().setCustomId('adm_toggle_rank_item').setPlaceholder('Выбери ранг (3–12)...').addOptions(options);
    return interaction.update({
      content: '🎖 **Управление заявками на ранг (с 3 по 12 включительно):**',
      components: [new ActionRowBuilder().addComponents(menu)]
    });
  }

  if (interaction.isStringSelectMenu() && customId === 'adm_toggle_rank_item') {
    const rankKey = interaction.values[0];
    let config = await getGuildConfig(guild.id);
    let closedRanks = Array.isArray(config?.roles?.closed_ranks) ? [...config.roles.closed_ranks] : [];
    const isClosed = closedRanks.includes(rankKey);
    closedRanks = isClosed ? closedRanks.filter((k) => k !== rankKey) : [...closedRanks, rankKey];
    config = await updateGuildConfig(guild.id, 'roles', 'closed_ranks', closedRanks);

    const bindData = config?.channels?.['panel_bind_roleapp_panel'];
    if (bindData) {
      const [chId, msgId] = bindData.split(':');
      const ch = await guild.channels.fetch(chId).catch(() => null);
      const msg = ch ? await ch.messages.fetch(msgId).catch(() => null) : null;
      if (msg) {
        await msg.edit({
          embeds: [await buildPanelEmbed(guild.id, 'roleapp_panel')],
          components: await buildPanelComponents(guild.id, 'roleapp_panel')
        }).catch(() => null);
      }
    }

        const options = RANK_APPS_LIST.map((r) => {
      const closed = closedRanks.includes(r.key);
      return { label: r.label, description: closed ? 'ЗАКРЫТО' : 'ОТКРЫТО', value: r.key, emoji: closed ? '🔴' : '🟢' };
    });
    const menu = new StringSelectMenuBuilder().setCustomId('adm_toggle_rank_item').setPlaceholder('Переключить ещё ранг...').addOptions(options);
    return interaction.update({
      content: `✅ Статус \`${rankKey}\` изменён на **${isClosed ? '🟢 ОТКРЫТ' : '🔴 ЗАКРЫТ'}**!`,
      components: [new ActionRowBuilder().addComponents(menu)]
    });
  }

    // ================= 1. СЛУЖЕБНЫЕ КАНАЛЫ =================
  if (interaction.isButton() && customId === 'adm_channels') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('adm_ch_group:main').setLabel('Основные каналы и категории').setEmoji('📌').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('adm_ch_group:logs').setLabel('Каналы логов').setEmoji('📜').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm_ch_status').setLabel('Что уже привязано?').setEmoji('📋').setStyle(ButtonStyle.Success)
    );
    return interaction.reply({
      content: '🔌 **Настройка служебных каналов:** выбери группу или посмотри текущий список:',
      components: [row],
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.isButton() && customId === 'adm_ch_status') {
    const config = await getGuildConfig(guild.id);
    const allSlots = [...CHANNEL_SLOTS.main, ...CHANNEL_SLOTS.logs];
    const lines = allSlots.map((s) => {
      const [sec, key] = s.value.split(':');
      const id = config?.[sec]?.[key];
      return `${id ? '🟢' : '⚪'} **${s.label}**: ${id ? `<#${id}>` : '*не выбран*'}`;
    });

    const embed = new EmbedBuilder()
      .setTitle('📋 Текущая привязка каналов и категорий')
      .setDescription(lines.join('\n').slice(0, 4000))
      .setColor('#5865F2');

    return interaction.update({ content: null, embeds: [embed], components: [] });
  }

  if (interaction.isButton() && customId.startsWith('adm_ch_group:')) {
    const group = customId.split(':')[1];
    const menu = new StringSelectMenuBuilder()
      .setCustomId(`adm_select_ch_slot:${group}`)
      .setPlaceholder('Выбери, какой канал настраиваем...')
      .addOptions(CHANNEL_SLOTS[group]);
    return interaction.update({
      content: `🔌 **Шаг 1/2:** Выбери из списка, для какой задачи ты хочешь назначить канал:`,
      components: [new ActionRowBuilder().addComponents(menu)]
    });
  }

  if (interaction.isStringSelectMenu() && customId.startsWith('adm_select_ch_slot:')) {
    const group = customId.split(':')[1];
    const slot = interaction.values[0];
    const slotObj = CHANNEL_SLOTS[group]?.find((s) => s.value === slot);
    const isCategory = slot.startsWith('categories:');

    const picker = new ChannelSelectMenuBuilder()
      .setCustomId(`adm_save_ch:${slot}`)
      .setPlaceholder(isCategory ? 'Выбери категорию (папку) на сервере...' : 'Выбери текстовый канал на сервере...')
      .setChannelTypes(isCategory ? [ChannelType.GuildCategory] : [ChannelType.GuildText]);

    return interaction.update({
      content:
        `👇 **Шаг 2/2 — Настройка:** **${slotObj?.label || slot}**\n` +
        `ℹ️ *${slotObj?.description || ''}*\n\n` +
        `Выбери нужный ${isCategory ? 'раздел (категорию)' : 'текстовый канал'} из меню ниже:`,
      components: [new ActionRowBuilder().addComponents(picker)]
    });
  }

  if (interaction.isChannelSelectMenu() && customId.startsWith('adm_save_ch:')) {
    const fullSlot = customId.split(':')[1] + ':' + customId.split(':')[2];
    const [section, key] = fullSlot.split(':');
    const selectedId = interaction.values[0];
    const allSlots = [...CHANNEL_SLOTS.main, ...CHANNEL_SLOTS.logs];
    const slotObj = allSlots.find((s) => s.value === fullSlot);

    await updateGuildConfig(guild.id, section, key, selectedId);
    await sendLog(guild, 'admin_panel', {
      title: '🔌 Привязан канал/категория',
      color: '#5865F2',
      user,
      fields: [
        { name: 'Назначение', value: slotObj?.label || key, inline: true },
        { name: 'Выбранный канал', value: `<#${selectedId}>`, inline: true }
      ]
    });
    return interaction.update({
      content: `✅ Готово! **${slotObj?.label || key}** теперь привязан к <#${selectedId}>.`,
      components: []
    });
  }

  // ================= 2. КОНСТРУКТОР ПАНЕЛЕЙ =================
  if (interaction.isButton() && customId === 'adm_constructor') {
    const menu = new StringSelectMenuBuilder().setCustomId('adm_edit_panel_select').setPlaceholder('Выбери панель...').addOptions(PANELS_LIST);
    return interaction.reply({ content: '🎨 **Конструктор панелей:** выбери панель:', components: [new ActionRowBuilder().addComponents(menu)], flags: MessageFlags.Ephemeral });
  }

  if (interaction.isStringSelectMenu() && customId === 'adm_edit_panel_select') {
    const panelKey = interaction.values[0];
    const panel = await getPanelConfig(guild.id, panelKey);
    const modal = new ModalBuilder().setCustomId(`adm_modal_panel:${panelKey}`).setTitle('Редактор панели');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('p_title').setLabel('Заголовок').setStyle(TextInputStyle.Short).setValue(panel.title || '').setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('p_desc').setLabel('Текст').setStyle(TextInputStyle.Paragraph).setValue(panel.description || '').setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('p_image').setLabel('Ссылка на фото (необязательно)').setStyle(TextInputStyle.Short).setValue(panel.image_url || '').setRequired(false)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('p_footer').setLabel('Подпись снизу').setStyle(TextInputStyle.Short).setValue(panel.footer_text || 'Begov Family System').setRequired(false)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('p_color').setLabel('Цвет HEX (#5865F2)').setStyle(TextInputStyle.Short).setValue(panel.color || '#5865F2').setRequired(false))
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && customId.startsWith('adm_modal_panel:')) {
    const panelKey = customId.split(':')[1];
    const title = interaction.fields.getTextInputValue('p_title');
    const description = interaction.fields.getTextInputValue('p_desc');
    const image_url = interaction.fields.getTextInputValue('p_image') || null;
    const footer_text = interaction.fields.getTextInputValue('p_footer') || 'Begov Family System';
    const color = interaction.fields.getTextInputValue('p_color') || '#5865F2';
    await updatePanelConfig(guild.id, panelKey, { title, description, image_url, footer_text, color });
    return interaction.reply({ content: `✅ Панель \`${panelKey}\` сохранена! Нажми **Мастер панелей -> 🔄 Обновить все панели**.`, flags: MessageFlags.Ephemeral });
  }

    // ================= 3. МАСТЕР ПАНЕЛЕЙ =================
  if (interaction.isButton() && customId === 'adm_master') {
    const config = await getGuildConfig(guild.id);
    const boundList = PANELS_LIST.filter((p) => p.value !== 'welcome_panel')
      .map((p) => {
        const saved = config?.channels?.[`panel_bind_${p.value}`];
        const chId = saved ? saved.split(':')[0] : null;
        return `${chId ? '🟢' : '⚪'} **${p.label}**: ${chId ? `<#${chId}>` : '*не привязана*'}`;
      })
      .join('\n');

    const embed = new EmbedBuilder()
      .setTitle('📟 Мастер панелей управления')
      .setDescription(
        'Привяжи каждую панель к своему каналу. Кнопка **«Обновить все панели»** редактирует их на месте без удаления и спама.\n\n' +
        boundList
      )
      .setColor('#57F287');

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('adm_master_bind')
        .setLabel('Привязать панель к каналу')
        .setEmoji('🔗')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('adm_master_refresh_all')
        .setLabel('Обновить все панели')
        .setEmoji('🔄')
        .setStyle(ButtonStyle.Success)
    );

    return interaction.reply({
      embeds: [embed],
      components: [row],
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.isButton() && customId === 'adm_master_bind') {
    const menu = new StringSelectMenuBuilder()
      .setCustomId('adm_publish_select_panel')
      .setPlaceholder('Выбери панель для размещения...')
      .addOptions(PANELS_LIST.filter((p) => p.value !== 'welcome_panel'));

    return interaction.update({
      embeds: [],
      content: '🔗 **Шаг 1/2:** Выбери панель, которую хочешь опубликовать и привязать:',
      components: [new ActionRowBuilder().addComponents(menu)]
    });
  }

  if (interaction.isStringSelectMenu() && customId === 'adm_publish_select_panel') {
    const panelKey = interaction.values[0];
    const panelObj = PANELS_LIST.find((p) => p.value === panelKey);

    const chPicker = new ChannelSelectMenuBuilder()
      .setCustomId(`adm_publish_send:${panelKey}`)
      .setPlaceholder('Выбери текстовый канал...')
      .setChannelTypes([ChannelType.GuildText]);

    return interaction.update({
      content: `🔗 **Шаг 2/2:** Выбери канал, куда опубликовать панель **«${panelObj?.label || panelKey}»**:`,
      components: [new ActionRowBuilder().addComponents(chPicker)]
    });
  }

  if (interaction.isChannelSelectMenu() && customId.startsWith('adm_publish_send:')) {
    const panelKey = customId.split(':')[1];
    const panelObj = PANELS_LIST.find((p) => p.value === panelKey);
    const targetChannelId = interaction.values[0];
    const targetChannel = await guild.channels.fetch(targetChannelId).catch(() => null);

    if (!targetChannel) {
      return interaction.update({ content: '❌ Канал не найден.', components: [] });
    }

    const embed = await buildPanelEmbed(guild.id, panelKey);
    const components = await buildPanelComponents(guild.id, panelKey);
    const sentMsg = await targetChannel.send({ embeds: [embed], components });

    await updateGuildConfig(guild.id, 'channels', `panel_bind_${panelKey}`, `${targetChannelId}:${sentMsg.id}`);

    return interaction.update({
      content: `✅ Панель **«${panelObj?.label || panelKey}»** опубликована и привязана к <#${targetChannelId}>!`,
      components: []
    });
  }

  if (interaction.isButton() && customId === 'adm_master_refresh_all') {
    await interaction.deferUpdate();
    const config = await getGuildConfig(guild.id);
    let updatedCount = 0;
    let recreatedCount = 0;
    let skippedCount = 0;

    for (const p of PANELS_LIST) {
      if (p.value === 'welcome_panel') continue;
      const bindData = config?.channels?.[`panel_bind_${p.value}`];
      if (!bindData || !bindData.includes(':')) {
        skippedCount++;
        continue;
      }

      const [chId, msgId] = bindData.split(':');
      const channel = await guild.channels.fetch(chId).catch(() => null);
      if (!channel || !channel.isTextBased()) {
        skippedCount++;
        continue;
      }

      const embed = await buildPanelEmbed(guild.id, p.value);
      const components = await buildPanelComponents(guild.id, p.value);
      const existingMsg = await channel.messages.fetch(msgId).catch(() => null);

      if (existingMsg) {
        await existingMsg.edit({ embeds: [embed], components }).catch(() => null);
        updatedCount++;
      } else {
        const newMsg = await channel.send({ embeds: [embed], components }).catch(() => null);
        if (newMsg) {
          await updateGuildConfig(guild.id, 'channels', `panel_bind_${p.value}`, `${chId}:${newMsg.id}`);
          recreatedCount++;
        }
      }
    }

    return interaction.editReply({
      embeds: [],
      content:
        `✅ **Массовое обновление панелей завершено!**\n` +
        `• Отредактировано на месте: **${updatedCount}**\n` +
        `• Восстановлено заново: **${recreatedCount}**\n` +
        `• Ещё не привязано к каналам: **${skippedCount}**`,
      components: []
    });
  }


    // ================= 4. БЭКАП И БАЛЛЫ =================
  if (interaction.isButton() && customId === 'adm_backup') {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const [cfg, panels, users, shop] = await Promise.all([
      supabase.from('guild_config').select('*').eq('guild_id', guild.id),
      supabase.from('panels_config').select('*').eq('guild_id', guild.id),
      supabase.from('users').select('*').eq('guild_id', guild.id),
      supabase.from('shop_and_tasks').select('*').eq('guild_id', guild.id)
    ]);
    const file = new AttachmentBuilder(
      Buffer.from(JSON.stringify({ cfg: cfg.data, panels: panels.data, users: users.data, shop: shop.data }, null, 2)),
      { name: 'begov_backup.json' }
    );
    return interaction.editReply({ content: '💾 **Бэкап базы данных готов:**', files: [file] });
  }

  if (interaction.isButton() && (customId === 'adm_points_add' || customId === 'adm_points_sub')) {
    const mode = customId === 'adm_points_add' ? 'add' : 'sub';
    const userPicker = new UserSelectMenuBuilder().setCustomId(`adm_pts_user:${mode}`).setPlaceholder('Выбери игрока...');
    return interaction.reply({ content: '👇 Выбери участника:', components: [new ActionRowBuilder().addComponents(userPicker)], flags: MessageFlags.Ephemeral });
  }

  if (interaction.isUserSelectMenu() && customId.startsWith('adm_pts_user:')) {
    const mode = customId.split(':')[1];
    const targetId = interaction.values[0];
    const modal = new ModalBuilder().setCustomId(`adm_pts_modal:${mode}:${targetId}`).setTitle(mode === 'add' ? 'Начислить баллы' : 'Снять баллы');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('pts_amount').setLabel('Количество баллов').setStyle(TextInputStyle.Short).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('pts_reason').setLabel('Причина').setStyle(TextInputStyle.Short).setRequired(true))
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && customId.startsWith('adm_pts_modal:')) {
    const [, mode, targetId] = customId.split(':');
    const amount = Math.abs(parseInt(interaction.fields.getTextInputValue('pts_amount'), 10));
    const reason = interaction.fields.getTextInputValue('pts_reason');
    if (isNaN(amount) || amount <= 0) return interaction.reply({ content: '❌ Введи число > 0.', flags: MessageFlags.Ephemeral });

    let { data: uRow } = await supabase.from('users').select('*').eq('discord_id', targetId).single();
    if (!uRow) {
      const { data: created } = await supabase.from('users').insert([{ discord_id: targetId, guild_id: guild.id, points: 0 }]).select().single();
      uRow = created;
    }
    const newPoints = mode === 'add' ? (uRow.points || 0) + amount : Math.max(0, (uRow.points || 0) - amount);
    await supabase.from('users').update({ points: newPoints }).eq('discord_id', targetId);
    await sendLog(guild, 'points', {
      title: mode === 'add' ? '➕ Начислены баллы' : '➖ Сняты баллы',
      color: mode === 'add' ? '#57F287' : '#ED4245',
      user,
      fields: [{ name: 'Игрок', value: `<@${targetId}>`, inline: true }, { name: 'Баланс', value: `**${newPoints}**`, inline: true }, { name: 'Причина', value: reason }]
    });
    return interaction.reply({ content: `✅ Баланс <@${targetId}>: **${newPoints} баллов**.`, flags: MessageFlags.Ephemeral });
  }
}

async function buildPanelEmbed(guildId, panelKey) {
  const panel = await getPanelConfig(guildId, panelKey);
  const config = await getGuildConfig(guildId);
  let desc = panel.description || '';

  if (panelKey === 'family_apply_panel') {
    const captOpen = config?.roles?.status_capt_open !== 'closed';
    const rpOpen = config?.roles?.status_rp_open !== 'closed';
    desc += `\n\n**Актуальный статус набора:**\n• ⚔️ **Capt состав:** ${captOpen ? '🟢 ОТКРЫТ' : '🔴 ЗАКРЫТ'}\n• 🎭 **RP состав:** ${rpOpen ? '🟢 ОТКРЫТ' : '🔴 ЗАКРЫТ'}`;
  } else if (panelKey === 'roleapp_panel') {
    const closedRanks = Array.isArray(config?.roles?.closed_ranks) ? config.roles.closed_ranks : [];
    const ranksStatus = RANK_APPS_LIST.map((r) => `${closedRanks.includes(r.key) ? '🔴' : '🟢'} ${r.label}`).join('\n');
    desc += `\n\n**Доступные вакансии (с 3 по 12 ранг):**\n${ranksStatus}`;
  }

  const embed = new EmbedBuilder().setTitle(panel.title).setDescription(desc).setColor(panel.color || '#5865F2').setFooter({ text: panel.footer_text || 'Begov Family System' });
  if (panel.image_url) embed.setImage(panel.image_url);
  return embed;
}

async function buildPanelComponents(guildId, panelKey) {
  const config = await getGuildConfig(guildId);
  switch (panelKey) {
    case 'family_apply_panel': {
      const captOpen = config?.roles?.status_capt_open !== 'closed';
      const rpOpen = config?.roles?.status_rp_open !== 'closed';
      return [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('apply_open:capt').setLabel(captOpen ? 'Подать заявку (Capt)' : 'Набор (Capt) закрыт').setEmoji('⚔️').setStyle(captOpen ? ButtonStyle.Danger : ButtonStyle.Secondary).setDisabled(!captOpen),
          new ButtonBuilder().setCustomId('apply_open:rp').setLabel(rpOpen ? 'Подать заявку (RP)' : 'Набор (RP) закрыт').setEmoji('🎭').setStyle(rpOpen ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(!rpOpen)
        )
      ];
    }
    case 'roleapp_panel': {
      const closedRanks = Array.isArray(config?.roles?.closed_ranks) ? config.roles.closed_ranks : [];
      const anyOpen = closedRanks.length < RANK_APPS_LIST.length;
      return [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('roleapp_start').setLabel(anyOpen ? 'Подать заявку на ранг / отдел' : 'Все заявки на ранги закрыты').setEmoji('🎖').setStyle(anyOpen ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(!anyOpen)
        )
      ];
    }
    case 'portfolio_panel':
      return [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('port_create:test').setLabel('Портфель Test').setEmoji('🔰').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('port_create:main').setLabel('Портфель Begov / Main').setEmoji('📁').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('port_create:tier').setLabel('Портфель Tier 1-3').setEmoji('🏆').setStyle(ButtonStyle.Success)
      )];
    case 'points_panel':
      return [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('points_report_start').setLabel('Отправить отчёт на баллы').setEmoji('⭐').setStyle(ButtonStyle.Success))];
    case 'rankup_panel':
      return [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('rankup_report_start').setLabel('Подать отчёт на повышение').setEmoji('📈').setStyle(ButtonStyle.Primary))];
    case 'warn_work_panel':
      return [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('warn_action:work').setLabel('Отработать выговор').setEmoji('🛠').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('warn_action:appeal').setLabel('Обжаловать выговор').setEmoji('⚖️').setStyle(ButtonStyle.Secondary)
      )];
    case 'shop_panel':
      return [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('shop_open_menu').setLabel('Открыть витрину магазина').setEmoji('🛒').setStyle(ButtonStyle.Success))];
    case 'buyout_panel':
      return [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('buyout_report_start').setLabel('Отправить отчёт на скупку').setEmoji('📦').setStyle(ButtonStyle.Primary))];
    case 'afk_panel':
      return [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('afk_modal:afk').setLabel('Отойти в АФК').setEmoji('💤').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('afk_modal:vac').setLabel('Взять отпуск').setEmoji('🏖').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('afk_return').setLabel('Вернуться в строй').setEmoji('✅').setStyle(ButtonStyle.Success)
      )];
    case 'suggest_panel':
      return [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('suggest_modal:idea').setLabel('Предложение по улучшению').setEmoji('💡').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('suggest_modal:question').setLabel('Вопрос к лидеру').setEmoji('❓').setStyle(ButtonStyle.Secondary)
      )];
    case 'event_create_panel':
      return [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('event_create_start').setLabel('Создать сбор (МП / Капт)').setEmoji('📣').setStyle(ButtonStyle.Danger))];
    default:
      return [];
  }
}

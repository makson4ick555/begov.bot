import {
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  MessageFlags
} from 'discord.js';
import { supabase } from '../config/supabase.js';
import { getGuildConfig } from '../utils/configManager.js';
import { sendLog } from '../utils/logger.js';
import { hasPermission } from './rolesManager.js';

const activeEvents = new Map();

export async function handleEventsMapsInteraction(interaction) {
  const { customId, guild, user, member } = interaction;

  // ================= 1. СОЗДАНИЕ СБОРОВ (CAPT / МП / ВЗХ) =================
  if (interaction.isButton() && customId === 'event_create_start') {
    const canCreate = await hasPermission(member, 'perm_create_events');
    if (!canCreate) {
      return interaction.reply({ content: '⛔ У вас нет прав создавать сборы.', flags: MessageFlags.Ephemeral });
    }

    const menu = new StringSelectMenuBuilder()
      .setCustomId('ev_pick_type')
      .setPlaceholder('Выбери тип мероприятия...')
      .addOptions(
        { label: '⚔️ Капт / Бизвар', value: 'Капт / Бизвар', emoji: '⚔️' },
        { label: '🎯 Семейное МП', value: 'Семейное МП', emoji: '🎯' },
        { label: '📦 ВЗХ (Война за хаммеры)', value: 'ВЗХ', emoji: '📦' },
        { label: '🪖 ФЗ (Нападение на Форт-Занкудо)', value: 'ФЗ', emoji: '🪖' },
        { label: '📢 Общий регрупп состава', value: 'Общий регрупп', emoji: '📢' }
      );

    return interaction.reply({
      content: '📣 **Создание сбора:** выбери тип мероприятия:',
      components: [new ActionRowBuilder().addComponents(menu)],
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.isStringSelectMenu() && customId === 'ev_pick_type') {
    const eventType = interaction.values[0];
    const modal = new ModalBuilder()
      .setCustomId(`ev_modal:${eventType}`)
      .setTitle(`Сбор: ${eventType.slice(0, 30)}`);

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('ev_time')
          .setLabel('Время сбора (например: 20:00 МСК)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('ev_place')
          .setLabel('Место сбора и голосовой канал')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('ev_info')
          .setLabel('Доп. информация (дресс-код, ганы, задачи)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(false)
      )
    );

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && customId.startsWith('ev_modal:')) {
    const eventType = customId.split(':')[1];
    const time = interaction.fields.getTextInputValue('ev_time');
    const place = interaction.fields.getTextInputValue('ev_place');
    const info = interaction.fields.getTextInputValue('ev_info') || 'Быть в строю вовремя с полным закупом.';

    const config = await getGuildConfig(guild.id);
    const pubChId = config?.channels?.events_pub;

    if (!pubChId) {
      return interaction.reply({
        content: '❌ Канал для публикации сборов (`events_pub`) не привязан в админ-панели.',
        flags: MessageFlags.Ephemeral
      });
    }

    const pubCh = await guild.channels.fetch(pubChId).catch(() => null);
    if (!pubCh || !pubCh.isTextBased()) {
      return interaction.reply({ content: '❌ Канал сборов не найден.', flags: MessageFlags.Ephemeral });
    }

    const embed = new EmbedBuilder()
      .setTitle(`📣 ОБЪЯВЛЕН СБОР: ${eventType.toUpperCase()}`)
      .setDescription(info)
      .setColor(eventType.includes('Капт') ? '#ED4245' : '#5865F2')
      .addFields(
        { name: '⏰ Время сбора', value: `**${time}**`, inline: true },
        { name: '📍 Место / Войс', value: `**${place}**`, inline: true },
        { name: '👑 Собрал', value: `${user}`, inline: true },
        { name: '✅ Будут (0)', value: 'Пока никого', inline: true },
        { name: '⏳ Опоздают (0)', value: '—', inline: true },
        { name: '❌ Не смогут (0)', value: '—', inline: true }
      )
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ev_rsvp:yes').setLabel('Я буду').setEmoji('✅').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('ev_rsvp:late').setLabel('Опоздаю').setEmoji('⏳').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('ev_rsvp:no').setLabel('Не смогу').setEmoji('❌').setStyle(ButtonStyle.Danger)
    );

    const sentMsg = await pubCh.send({ content: '@everyone', embeds: [embed], components: [row] });
    activeEvents.set(sentMsg.id, {
      yes: new Set(),
      late: new Set(),
      no: new Set()
    });

    await sendLog(guild, 'events_log', {
      title: `📣 Создан сбор: ${eventType}`,
      color: '#5865F2',
      user,
      fields: [
        { name: 'Время', value: time, inline: true },
        { name: 'Место', value: place, inline: true },
        { name: 'Организатор', value: `${user}`, inline: true }
      ]
    });

    return interaction.reply({
      content: `✅ Сбор успешно опубликован в канале ${pubCh}!`,
      flags: MessageFlags.Ephemeral
    });
  }

  // Живая отметка участников на сбор
  if (interaction.isButton() && customId.startsWith('ev_rsvp:')) {
    const choice = customId.split(':')[1]; // 'yes', 'late', 'no'
    let state = activeEvents.get(interaction.message.id);
    if (!state) {
      state = { yes: new Set(), late: new Set(), no: new Set() };
      activeEvents.set(interaction.message.id, state);
    }

    state.yes.delete(user.id);
    state.late.delete(user.id);
    state.no.delete(user.id);
    state[choice].add(user.id);

    const formatList = (set) => (set.size ? [...set].map((id) => `<@${id}>`).join('\n').slice(0, 1000) : '—');

    const oldEmbed = interaction.message.embeds[0];
    const updatedEmbed = EmbedBuilder.from(oldEmbed).setFields(
      oldEmbed.fields[0],
      oldEmbed.fields[1],
      oldEmbed.fields[2],
      { name: `✅ Будут (${state.yes.size})`, value: formatList(state.yes), inline: true },
      { name: `⏳ Опоздают (${state.late.size})`, value: formatList(state.late), inline: true },
      { name: `❌ Не смогут (${state.no.size})`, value: formatList(state.no), inline: true }
    );

    return interaction.update({ embeds: [updatedEmbed] });
  }

  // ================= 2. КАРТЫ КАПТОВ (АДМИНКА И КАТАЛОГ) =================
  if (interaction.isButton() && customId === 'adm_maps') {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('mp_add_modal').setLabel('Добавить карту').setEmoji('➕').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('mp_del_menu').setLabel('Удалить карту').setEmoji('🗑️').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('mp_pub_channel').setLabel('Опубликовать каталог карт').setEmoji('📤').setStyle(ButtonStyle.Primary)
    );

    return interaction.reply({
      content: '🗺️ **Управление картами каптов:** выбери действие:',
      components: [row],
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.isButton() && customId === 'mp_add_modal') {
    const modal = new ModalBuilder()
      .setCustomId('mp_add_submit')
      .setTitle('Добавление карты каптов');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('m_name').setLabel('Название карты (например: Стройка / Порт)').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('m_img').setLabel('Прямая ссылка на фото карты (https://...)').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('m_desc').setLabel('Позиции / Колл-ауты / Тактика').setStyle(TextInputStyle.Paragraph).setRequired(false)
      )
    );

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && customId === 'mp_add_submit') {
    const map_name = interaction.fields.getTextInputValue('m_name');
    const image_url = interaction.fields.getTextInputValue('m_img').trim();
    const description = interaction.fields.getTextInputValue('m_desc') || 'Стандартная тактика и позиции.';

    if (!image_url.startsWith('http')) {
      return interaction.reply({ content: '❌ Укажи корректную ссылку на изображение (начинается с http/https).', flags: MessageFlags.Ephemeral });
    }

    await supabase.from('capt_maps').insert([{
      guild_id: guild.id,
      map_name,
      image_url,
      description
    }]);

    return interaction.reply({
      content: `✅ Карта **«${map_name}»** успешно добавлена в базу!`,
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.isButton() && customId === 'mp_del_menu') {
    const { data: maps } = await supabase.from('capt_maps').select('*').eq('guild_id', guild.id);
    if (!maps?.length) {
      return interaction.reply({ content: '📭 Список карт пуст.', flags: MessageFlags.Ephemeral });
    }

    const menu = new StringSelectMenuBuilder()
      .setCustomId('mp_del_confirm')
      .setPlaceholder('Выбери карту для удаления...')
      .addOptions(maps.slice(0, 25).map((m) => ({ label: m.map_name, value: String(m.id), emoji: '🗺️' })));

    return interaction.update({ content: '🗑️ Выбери карту для удаления:', components: [new ActionRowBuilder().addComponents(menu)] });
  }

  if (interaction.isStringSelectMenu() && customId === 'mp_del_confirm') {
        const id = parseInt(interaction.values[0], 10);
    await supabase.from('capt_maps').delete().eq('id', id);
    return interaction.update({ content: '✅ Карта удалена.', components: [] });
  }

  if (interaction.isButton() && customId === 'mp_pub_channel') {
    const chPicker = new ChannelSelectMenuBuilder()
      .setCustomId('mp_pub_send')
      .setPlaceholder('Выбери канал для каталога карт каптов...')
      .setChannelTypes([ChannelType.GuildText]);

    return interaction.update({ content: '📤 Выбери канал для публикации карт:', components: [new ActionRowBuilder().addComponents(chPicker)] });
  }

  if (interaction.isChannelSelectMenu() && customId === 'mp_pub_send') {
    const chId = interaction.values[0];
    const targetCh = await guild.channels.fetch(chId).catch(() => null);
    const { data: maps } = await supabase.from('capt_maps').select('*').eq('guild_id', guild.id);

    if (!maps?.length) {
      return interaction.update({ content: '❌ Сначала добавь хотя бы одну карту через «Добавить карту».', components: [] });
    }

    const menu = new StringSelectMenuBuilder()
      .setCustomId('mp_view_select')
      .setPlaceholder('🗺️ Выбери карту капта для просмотра...')
      .addOptions(maps.slice(0, 25).map((m) => ({ label: m.map_name, value: String(m.id), emoji: '🗺️' })));

    const embed = new EmbedBuilder()
      .setTitle('🗺️ Карты и тактики Capt состава')
      .setDescription('Выбери нужную локацию из меню ниже, чтобы открыть схему позиций и обозначений.')
      .setColor('#ED4245')
      .setFooter({ text: 'Begov Family Capt Department' });

    await targetCh.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)] });
    return interaction.update({ content: `✅ Каталог карт опубликован в ${targetCh}!`, components: [] });
  }

  // Просмотр выбранной карты игроком
  if (interaction.isStringSelectMenu() && customId === 'mp_view_select') {
    const mapId = interaction.values[0];
    const { data: map } = await supabase.from('capt_maps').select('*').eq('id', mapId).single();
    if (!map) return interaction.reply({ content: '❌ Карта не найдена.', flags: MessageFlags.Ephemeral });

    const embed = new EmbedBuilder()
      .setTitle(`🗺️ Карта: ${map.map_name}`)
      .setDescription(map.description || '')
      .setImage(map.image_url)
      .setColor('#ED4245');

    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
}

import {
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags
} from 'discord.js';
import { supabase } from '../config/supabase.js';
import { getGuildConfig } from '../utils/configManager.js';
import { sendLog } from '../utils/logger.js';
import { hasPermission } from './rolesManager.js';
import { RANK_APPS_LIST, DEPT_BRANCHES } from './adminHandler.js';

export async function handleRankAppInteraction(interaction) {
  const { customId, guild, user, member } = interaction;

  // 1. Кнопка "Подать заявку на ранг / отдел"
  if (interaction.isButton() && customId === 'roleapp_start') {
    const config = await getGuildConfig(guild.id);
    const closedRanks = Array.isArray(config?.roles?.closed_ranks) ? config.roles.closed_ranks : [];
    const openRanks = RANK_APPS_LIST.filter((r) => !closedRanks.includes(r.key));

    if (!openRanks.length) {
      return interaction.reply({ content: '🔴 Все заявки на ранги сейчас закрыты.', flags: MessageFlags.Ephemeral });
    }

    const menu = new StringSelectMenuBuilder()
      .setCustomId('roleapp_pick_rank')
      .setPlaceholder('Выбери желаемый ранг (3–12)...')
      .addOptions(
        openRanks.map((r) => ({
          label: r.label,
          description: r.hasBranch ? 'Потребуется выбрать отдел' : 'Подача анкеты на должность',
          value: r.key,
          emoji: '🎖'
        }))
      );

    return interaction.reply({
      content: '🎖 **Шаг 1:** Выбери ранг, на который подаёшь заявку:',
      components: [new ActionRowBuilder().addComponents(menu)],
      flags: MessageFlags.Ephemeral
    });
  }

  // 2. Выбор ранга (если 6–9 ранг — показываем выбор отдела; иначе сразу форму)
  if (interaction.isStringSelectMenu() && customId === 'roleapp_pick_rank') {
    const rankKey = interaction.values[0];
    const rankObj = RANK_APPS_LIST.find((r) => r.key === rankKey);

    if (rankObj?.hasBranch) {
      const branchMenu = new StringSelectMenuBuilder()
        .setCustomId(`roleapp_pick_branch:${rankKey}`)
        .setPlaceholder('Выбери отдел для этого ранга...')
        .addOptions(
          DEPT_BRANCHES.map((b) => ({
            label: `${rankObj.label.split(' (')[0]} — Отдел ${b.label}`,
            value: b.key,
            emoji: '🌿'
          }))
        );

      return interaction.update({
        content: `🌿 **Шаг 2 (${rankObj.label.split(' (')[0]}):** Выбери отдел:`,
        components: [new ActionRowBuilder().addComponents(branchMenu)]
      });
    }

    return showRankAppModal(interaction, rankKey, 'none');
  }

  // 3. Выбор ветки отдела для 6–9 рангов
  if (interaction.isStringSelectMenu() && customId.startsWith('roleapp_pick_branch:')) {
    const rankKey = customId.split(':')[1];
    const branchKey = interaction.values[0];
    return showRankAppModal(interaction, rankKey, branchKey);
  }

  // 4. Отправка анкеты на ранг
  if (interaction.isModalSubmit() && customId.startsWith('roleapp_submit:')) {
    const [, rankKey, branchKey] = customId.split(':');
    const config = await getGuildConfig(guild.id);
    const targetChannelId = config?.channels?.rank_reports || config?.channels?.recruit_apps;

    if (!targetChannelId) {
      return interaction.reply({ content: '❌ Канал для проверки заявок не привязан в админ-панели.', flags: MessageFlags.Ephemeral });
    }

    const rankObj = RANK_APPS_LIST.find((r) => r.key === rankKey);
    const branchObj = DEPT_BRANCHES.find((b) => b.key === branchKey);
    const fullPosition = branchObj
      ? `${rankObj?.label.split(' (')[0]} — Отдел ${branchObj.label}`
      : (rankObj?.label || rankKey);

    const nick = interaction.fields.getTextInputValue('ra_nick');
    const exp = interaction.fields.getTextInputValue('ra_exp');
    const plans = interaction.fields.getTextInputValue('ra_plans');
    const online = interaction.fields.getTextInputValue('ra_online');

    const isSeniorPlus = [
      'rank_6_senior',
      'rank_7_dephigh',
      'rank_8_depcur',
      'rank_9_curator',
      'rank_10_coller',
      'rank_11_assistant',
      'rank_12_advisor'
    ].includes(rankKey);

    const { data: ticket, error } = await supabase
      .from('tickets_and_reports')
      .insert([{
        guild_id: guild.id,
        user_id: user.id,
        report_type: 'role_app',
        status: 'pending',
        payload: { rankKey, branchKey, fullPosition, nick, exp, plans, online, isSeniorPlus }
      }])
      .select()
      .single();

    if (error || !ticket) {
      return interaction.reply({ content: '❌ Ошибка сохранения заявки в базу.', flags: MessageFlags.Ephemeral });
    }

    const targetChannel = await guild.channels.fetch(targetChannelId).catch(() => null);
    if (targetChannel && targetChannel.isTextBased()) {
      const embed = new EmbedBuilder()
        .setTitle(`🎖 Заявка на должность #${ticket.id}`)
        .setColor('#FEE75C')
        .setThumbnail(user.displayAvatarURL())
        .addFields(
          { name: 'Кандидат', value: `${user} (\`${nick}\`)`, inline: true },
          { name: 'Желаемый ранг / отдел', value: `**${fullPosition}**`, inline: true },
          { name: 'Средний онлайн', value: online, inline: true },
          { name: 'Опыт на руководящих/отдельских постах', value: exp.slice(0, 1024), inline: false },
          { name: 'Планы по развитию отдела / семьи', value: plans.slice(0, 1024), inline: false }
        )
        .setFooter({ text: isSeniorPlus ? 'Проверка: Leader Staff / Старший состав' : 'Проверка: Старший состав отделов' })
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ra_approve:${ticket.id}`).setLabel('Одобрить заявку').setEmoji('✅').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`ra_reject:${ticket.id}`).setLabel('Отклонить').setEmoji('❌').setStyle(ButtonStyle.Danger)
      );

      await targetChannel.send({ embeds: [embed], components: [row] });
    }

    await sendLog(guild, 'rank_reports', {
      title: `📝 Подана заявка на ранг #${ticket.id}`,
      color: '#FEE75C',
      user,
      fields: [
        { name: 'Игрок', value: `${user} (\`${nick}\`)`, inline: true },
        { name: 'Должность', value: fullPosition, inline: true }
      ]
    });

    return interaction.reply({
      content: `✅ Ваша заявка на **${fullPosition}** успешно отправлена на рассмотрение!`,
      flags: MessageFlags.Ephemeral
    });
  }

  // 5. Проверка заявки на ранг (Одобрить / Отклонить — БЕЗ авто-выдачи ролей)
  if (interaction.isButton() && (customId.startsWith('ra_approve:') || customId.startsWith('ra_reject:'))) {
    const [action, ticketId] = customId.split(':');
    const { data: ticket } = await supabase.from('tickets_and_reports').select('*').eq('id', ticketId).single();
    if (!ticket) return interaction.reply({ content: '❌ Заявка не найдена.', flags: MessageFlags.Ephemeral });

    const reqPerm = ticket.payload?.isSeniorPlus ? 'perm_leader_staff' : 'perm_rankup_check';
    const canCheck = (await hasPermission(member, reqPerm)) || (await hasPermission(member, 'perm_leader_staff'));
    if (!canCheck) {
      return interaction.reply({ content: '⛔ У вас недостаточно прав для проверки заявок на этот ранг.', flags: MessageFlags.Ephemeral });
    }

    if (ticket.status !== 'pending') {
      return interaction.reply({ content: '⚠️ Эта заявка уже рассмотрена.', flags: MessageFlags.Ephemeral });
    }

    const isApprove = action === 'ra_approve';
    await supabase
      .from('tickets_and_reports')
      .update({ status: isApprove ? 'approved' : 'rejected', reviewer_id: user.id })
      .eq('id', ticket.id);

    const updatedEmbed = EmbedBuilder.from(interaction.message.embeds[0])
      .setColor(isApprove ? '#57F287' : '#ED4245')
      .setFooter({ text: `${isApprove ? 'Одобрил' : 'Отклонил'}: ${user.tag}` });

    await interaction.update({ embeds: [updatedEmbed], components: [] });

    const targetMember = await guild.members.fetch(ticket.user_id).catch(() => null);
    if (targetMember) {
      await targetMember.send(
        isApprove
          ? `✅ Ваша заявка на должность **${ticket.payload?.fullPosition}** одобрена проверяющим ${user.tag}!`
          : `❌ Ваша заявка на должность **${ticket.payload?.fullPosition}** отклонена проверяющим ${user.tag}.`
      ).catch(() => null);
    }

    await sendLog(guild, 'rank_changes', {
      title: isApprove ? `✅ Одобрена заявка на ранг #${ticket.id}` : `❌ Отклонена заявка на ранг #${ticket.id}`,
      color: isApprove ? '#57F287' : '#ED4245',
      user,
      fields: [
        { name: 'Кандидат', value: `<@${ticket.user_id}>`, inline: true },
        { name: 'Должность', value: ticket.payload?.fullPosition || '—', inline: true },
        { name: 'Проверяющий', value: `${user}`, inline: true }
      ]
    });
  }
}

function showRankAppModal(interaction, rankKey, branchKey) {
  const modal = new ModalBuilder()
    .setCustomId(`roleapp_submit:${rankKey}:${branchKey}`)
    .setTitle('Анкета на должность');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('ra_nick').setLabel('Ваш игровой Ник и текущий ранг').setStyle(TextInputStyle.Short).setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('ra_online').setLabel('Ваш средний дневной онлайн и часовой пояс').setStyle(TextInputStyle.Short).setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('ra_exp').setLabel('Опыт работы в данном отделе / на должности').setStyle(TextInputStyle.Paragraph).setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('ra_plans').setLabel('Чем планируете заниматься и какие идеи есть?').setStyle(TextInputStyle.Paragraph).setRequired(true)
    )
  );

  return interaction.showModal(modal);
}

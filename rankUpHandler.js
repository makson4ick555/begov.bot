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
import { FAMILY_RANKS, hasPermission } from './rolesManager.js';
import { DEPT_BRANCHES } from './adminHandler.js';

const PROMO_RANKS = [
  { key: 'rank_2', label: '2 | Begov', branchPrefix: null, isSeniorPlus: false },
  { key: 'rank_3', label: '3 | Main', branchPrefix: null, isSeniorPlus: false },
  { key: 'rank_4', label: '4 | Main+', branchPrefix: null, isSeniorPlus: false },
  { key: 'rank_5', label: '5 | Recruit', branchPrefix: null, isSeniorPlus: false },
  { key: 'rank_6', label: '6 | Senior (Выбор отдела)', branchPrefix: 'r6', isSeniorPlus: true },
  { key: 'rank_7', label: '7 | Dep.High (Выбор отдела)', branchPrefix: 'r7', isSeniorPlus: true },
  { key: 'rank_8', label: '8 | Dep. Curator (Выбор отдела)', branchPrefix: 'r8', isSeniorPlus: true },
  { key: 'rank_9', label: '9 | Curator (Выбор отдела)', branchPrefix: 'r9', isSeniorPlus: true },
  { key: 'rank_10', label: '10 | Coller', branchPrefix: null, isSeniorPlus: true },
  { key: 'rank_11', label: '11 | Assistant Leader', branchPrefix: null, isSeniorPlus: true },
  { key: 'rank_12', label: '12 | Advisor Leader', branchPrefix: null, isSeniorPlus: true },
  { key: 'rank_13', label: '13 | Dep leader', branchPrefix: null, isSeniorPlus: true }
];

export async function handleRankUpInteraction(interaction) {
  const { customId, guild, user, member } = interaction;

  // 1. Старт отчёта на повышение
  if (interaction.isButton() && customId === 'rankup_report_start') {
    const menu = new StringSelectMenuBuilder()
      .setCustomId('ru_pick_rank')
      .setPlaceholder('Выбери ранг, на который повышаешься...')
      .addOptions(
        PROMO_RANKS.map((r) => ({
          label: r.label,
          description: r.isSeniorPlus ? 'Проверка: Leader Staff' : 'Проверка: Старший состав',
          value: r.key,
          emoji: '📈'
        }))
      );

    return interaction.reply({
      content: '📈 **Отчёт на повышение:** выбери целевой ранг:',
      components: [new ActionRowBuilder().addComponents(menu)],
      flags: MessageFlags.Ephemeral
    });
  }

  // 2. Выбор ранга (если 6–9 — выбор ветки отдела)
  if (interaction.isStringSelectMenu() && customId === 'ru_pick_rank') {
    const rankKey = interaction.values[0];
    const rObj = PROMO_RANKS.find((r) => r.key === rankKey);

    if (rObj?.branchPrefix) {
      const bMenu = new StringSelectMenuBuilder()
        .setCustomId(`ru_pick_branch:${rankKey}`)
        .setPlaceholder('Выбери отдел...')
        .addOptions(
          DEPT_BRANCHES.map((b) => ({
            label: `${rObj.label.split(' (')[0]} — ${b.label}`,
            value: `${rObj.branchPrefix}_${b.key}`,
            emoji: '🌿'
          }))
        );

      return interaction.update({
        content: `🌿 **Выбери ветку отдела для ${rObj.label.split(' (')[0]}:**`,
        components: [new ActionRowBuilder().addComponents(bMenu)]
      });
    }

    return openRankUpModal(interaction, rankKey, 'none');
  }

  if (interaction.isStringSelectMenu() && customId.startsWith('ru_pick_branch:')) {
    const rankKey = customId.split(':')[1];
    const branchFull = interaction.values[0];
    return openRankUpModal(interaction, rankKey, branchFull);
  }

  // 3. Отправка отчёта на повышение
  if (interaction.isModalSubmit() && customId.startsWith('ru_submit:')) {
    const [, rankKey, branchFull] = customId.split(':');
    const config = await getGuildConfig(guild.id);
    const reviewChId = config?.channels?.rank_reports;

    if (!reviewChId) {
      return interaction.reply({ content: '❌ Канал для отчётов на повышение не привязан в админ-панели.', flags: MessageFlags.Ephemeral });
    }

    const rObj = PROMO_RANKS.find((r) => r.key === rankKey);
    const branchKeyRaw = branchFull !== 'none' ? branchFull.split('_').slice(1).join('_') : null;
    const bObj = branchKeyRaw ? DEPT_BRANCHES.find((b) => b.key === branchKeyRaw) : null;

    const targetRankName = bObj
      ? `${rObj?.label.split(' (')[0]} (${bObj.label})`
      : (rObj?.label || rankKey);

    const nick = interaction.fields.getTextInputValue('ru_nick');
    const workDone = interaction.fields.getTextInputValue('ru_work');
    const proofs = interaction.fields.getTextInputValue('ru_proof');

    const { data: ticket } = await supabase
      .from('tickets_and_reports')
      .insert([{
        guild_id: guild.id,
        user_id: user.id,
        report_type: 'rank_up',
        status: 'pending',
        payload: {
          rankKey,
          branchFull,
          targetRankName,
          isSeniorPlus: Boolean(rObj?.isSeniorPlus),
          nick,
          workDone,
          proofs
        }
      }])
      .select()
      .single();

    const reviewCh = await guild.channels.fetch(reviewChId).catch(() => null);
    if (reviewCh && reviewCh.isTextBased()) {
      const embed = new EmbedBuilder()
        .setTitle(`📈 Отчёт на повышение #${ticket.id}`)
        .setColor('#5865F2')
        .setThumbnail(user.displayAvatarURL())
        .addFields(
          { name: 'Сотрудник', value: `${user} (\`${nick}\`)`, inline: true },
          { name: 'Повышение на ранг', value: `**${targetRankName}**`, inline: true },
          { name: 'Проделанная работа', value: workDone.slice(0, 1024), inline: false },
          { name: 'Доказательства / Скриншоты', value: proofs.slice(0, 1024), inline: false }
        )
        .setFooter({ text: rObj?.isSeniorPlus ? 'Проверка: только Leader Staff' : 'Проверка: Старший состав' })
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ru_approve:${ticket.id}`).setLabel('Принять и выдать роли').setEmoji('✅').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`ru_reject:${ticket.id}`).setLabel('Отклонить').setEmoji('❌').setStyle(ButtonStyle.Danger)
      );

      await reviewCh.send({ embeds: [embed], components: [row] });
    }

    return interaction.reply({
      content: `✅ Ваш отчёт на повышение до **${targetRankName}** отправлен на проверку!`,
      flags: MessageFlags.Ephemeral
    });
  }

  // 4. Проверка отчёта на повышение (Выдача новых ролей и снятие старых)
  if (interaction.isButton() && (customId.startsWith('ru_approve:') || customId.startsWith('ru_reject:'))) {
    const [action, ticketId] = customId.split(':');
    const { data: ticket } = await supabase.from('tickets_and_reports').select('*').eq('id', ticketId).single();
    if (!ticket) return interaction.reply({ content: '❌ Отчёт не найдена.', flags: MessageFlags.Ephemeral });

    const needLeader = ticket.payload?.isSeniorPlus;
    const canReview = needLeader
      ? await hasPermission(member, 'perm_leader_staff')
      : (await hasPermission(member, 'perm_rankup_check')) || (await hasPermission(member, 'perm_leader_staff'));

    if (!canReview) {
      return interaction.reply({
        content: needLeader
          ? '⛔ Отчёты на Senior (6 ранг) и выше проверяет только **Leader Staff**.'
          : '⛔ У вас нет прав проверять отчёты на повышение.',
        flags: MessageFlags.Ephemeral
      });
    }

    if (ticket.status !== 'pending') {
      return interaction.reply({ content: '⚠️ Этот отчёт уже проверен.', flags: MessageFlags.Ephemeral });
    }

    const isApprove = action === 'ru_approve';
    await supabase
      .from('tickets_and_reports')
      .update({ status: isApprove ? 'approved' : 'rejected', reviewer_id: user.id })
      .eq('id', ticket.id);

    if (isApprove) {
      const config = await getGuildConfig(guild.id);
      const rolesCfg = config?.roles || {};
      const targetMember = await guild.members.fetch(ticket.user_id).catch(() => null);

      if (targetMember) {
        const oldRoleIds = [];
        for (const r of FAMILY_RANKS) {
          if (rolesCfg[r.key] && targetMember.roles.cache.has(rolesCfg[r.key])) {
            oldRoleIds.push(rolesCfg[r.key]);
          }
        }
        for (const [k, val] of Object.entries(rolesCfg)) {
          if (k.startsWith('branch_') && typeof val === 'string' && targetMember.roles.cache.has(val)) {
            oldRoleIds.push(val);
          }
        }

        if (oldRoleIds.length) {
          await targetMember.roles.remove(oldRoleIds).catch(() => null);
        }

        const newRolesToAdd = [];
        const mainRankRoleId = rolesCfg[ticket.payload?.rankKey];
        if (mainRankRoleId) newRolesToAdd.push(mainRankRoleId);

        if (ticket.payload?.branchFull && ticket.payload.branchFull !== 'none') {
          const branchRoleId = rolesCfg[`branch_${ticket.payload.branchFull}`];
          if (branchRoleId) newRolesToAdd.push(branchRoleId);
        }

        if (newRolesToAdd.length) {
          await targetMember.roles.add(newRolesToAdd).catch(() => null);
        }

        await targetMember.send(
          `🎉 Ваш отчёт на повышение одобрен проверяющим ${user.tag}! Ваш новый ранг: **${ticket.payload?.targetRankName}**.`
        ).catch(() => null);
      }

      await supabase
        .from('users')
        .update({ rank_name: ticket.payload?.targetRankName })
        .eq('discord_id', ticket.user_id);

      await sendLog(guild, 'rank_changes', {
        title: `🎖 Повышение в ранге (Отчёт #${ticket.id})`,
        color: '#57F287',
        user,
        fields: [
          { name: 'Сотрудник', value: `<@${ticket.user_id}>`, inline: true },
          { name: 'Новый ранг', value: `**${ticket.payload?.targetRankName}**`, inline: true },
          { name: 'Повысил', value: `${user}`, inline: true }
        ]
      });
    } else {
            const targetMember = await guild.members.fetch(ticket.user_id).catch(() => null);
      if (targetMember) {
        await targetMember.send(
          `❌ Ваш отчёт на повышение до **${ticket.payload?.targetRankName}** отклонён проверяющим ${user.tag}.`
        ).catch(() => null);
      }
    }

    const updatedEmbed = EmbedBuilder.from(interaction.message.embeds[0])
      .setColor(isApprove ? '#57F287' : '#ED4245')
      .setFooter({ text: `${isApprove ? 'Повысил' : 'Отклонил'}: ${user.tag}` });

    return interaction.update({ embeds: [updatedEmbed], components: [] });
  }
}

function openRankUpModal(interaction, rankKey, branchFull) {
  const modal = new ModalBuilder()
    .setCustomId(`ru_submit:${rankKey}:${branchFull}`)
    .setTitle('Отчёт на повышение');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('ru_nick').setLabel('Ваш игровой Ник и Static').setStyle(TextInputStyle.Short).setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('ru_work').setLabel('Что было выполнено для повышения?').setStyle(TextInputStyle.Paragraph).setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('ru_proof').setLabel('Ссылки на скриншоты / откаты').setStyle(TextInputStyle.Paragraph).setRequired(true)
    )
  );

  return interaction.showModal(modal);
}

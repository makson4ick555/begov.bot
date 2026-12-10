import {
  EmbedBuilder,
  ActionRowBuilder,
  UserSelectMenuBuilder,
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

async function syncWarnRoles(member, config, warnCount) {
  if (!member) return;
  const r = config?.roles || {};
  const allWarnRoles = [r.warn_1, r.warn_2, r.warn_3].filter(Boolean);
  if (allWarnRoles.length) {
    await member.roles.remove(allWarnRoles).catch(() => null);
  }
  if (warnCount === 1 && r.warn_1) await member.roles.add(r.warn_1).catch(() => null);
  if (warnCount === 2 && r.warn_2) await member.roles.add(r.warn_2).catch(() => null);
  if (warnCount >= 3 && r.warn_3) await member.roles.add(r.warn_3).catch(() => null);
}

export async function handleWarnsInteraction(interaction) {
  const { customId, guild, user, member } = interaction;

  // ================= 1. ВЫДАЧА / СНЯТИЕ ВЫГОВОРА ИЗ АДМИНКИ =================
  if (interaction.isButton() && customId === 'adm_warn_panel') {
    const canWarn = await hasPermission(member, 'perm_warn_manage');
    if (!canWarn) {
      return interaction.reply({ content: '⛔ У вас нет прав управлять выговорами.', flags: MessageFlags.Ephemeral });
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('wn_adm_pick:give').setLabel('Выдать выговор (+1/3)').setEmoji('⚠️').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('wn_adm_pick:remove').setLabel('Снять выговор (-1/3)').setEmoji('🛡️').setStyle(ButtonStyle.Success)
    );

    return interaction.reply({
      content: '⚖️ **Управление выговорами (Discipline):** выбери действие:',
      components: [row],
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.isButton() && customId.startsWith('wn_adm_pick:')) {
    const mode = customId.split(':')[1];
    const userPicker = new UserSelectMenuBuilder()
      .setCustomId(`wn_adm_user:${mode}`)
      .setPlaceholder('Выбери участника...');

    return interaction.update({
      content: mode === 'give' ? '⚠️ Выбери игрока для выдачи выговора:' : '🛡️ Выбери игрока для снятия выговора:',
      components: [new ActionRowBuilder().addComponents(userPicker)]
    });
  }

  if (interaction.isUserSelectMenu() && customId.startsWith('wn_adm_user:')) {
    const mode = customId.split(':')[1];
    const targetId = interaction.values[0];

    const modal = new ModalBuilder()
      .setCustomId(`wn_adm_modal:${mode}:${targetId}`)
      .setTitle(mode === 'give' ? 'Выдать выговор' : 'Снять выговор');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('w_reason').setLabel('Причина / Пункт правил').setStyle(TextInputStyle.Paragraph).setRequired(true)
      )
    );
    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && customId.startsWith('wn_adm_modal:')) {
    const [, mode, targetId] = customId.split(':');
    const reason = interaction.fields.getTextInputValue('w_reason');
    const config = await getGuildConfig(guild.id);

    let { data: uRow } = await supabase.from('users').select('*').eq('discord_id', targetId).single();
    if (!uRow) {
      const { data: created } = await supabase
        .from('users')
        .insert([{ discord_id: targetId, guild_id: guild.id, warns: 0 }])
        .select()
        .single();
      uRow = created;
    }

    const currentWarns = uRow.warns || 0;
    const newWarns = mode === 'give' ? Math.min(3, currentWarns + 1) : Math.max(0, currentWarns - 1);

    await supabase.from('users').update({ warns: newWarns }).eq('discord_id', targetId);

    const targetMember = await guild.members.fetch(targetId).catch(() => null);
    await syncWarnRoles(targetMember, config, newWarns);

    if (targetMember) {
      await targetMember.send(
        mode === 'give'
          ? `⚠️ Вам выдан выговор на сервере **${guild.name}** (${newWarns}/3).\n**Причина:** ${reason}\n**Выдал:** ${user.tag}`
          : `🛡️ С вас снят выговор на сервере **${guild.name}** (Текущий статус: ${newWarns}/3).\n**Причина:** ${reason}\n**Снял:** ${user.tag}`
      ).catch(() => null);
    }

    await sendLog(guild, mode === 'give' ? 'warn_give' : 'warn_work', {
      title: mode === 'give' ? `⚠️ Выдан выговор (${newWarns}/3)` : `🛡️ Снят выговор (${newWarns}/3)`,
      color: mode === 'give' ? '#ED4245' : '#57F287',
      user,
      fields: [
        { name: 'Участник', value: `<@${targetId}>`, inline: true },
        { name: 'Выговоры', value: `**${newWarns}/3**`, inline: true },
        { name: 'Исполнитель', value: `${user}`, inline: true },
        { name: 'Причина', value: reason, inline: false }
      ]
    });

    return interaction.reply({
      content: `✅ Статус выговоров <@${targetId}> обновлён: **${newWarns}/3**.`,
      flags: MessageFlags.Ephemeral
    });
  }

  // ================= 2. ОТРАБОТКА И ОБЖАЛОВАНИЕ ОТ ИГРОКА =================
  if (interaction.isButton() && customId.startsWith('warn_action:')) {
    const type = customId.split(':')[1]; // 'work' или 'appeal'
    const { data: uRow } = await supabase.from('users').select('warns').eq('discord_id', user.id).single();
    const warns = uRow?.warns || 0;

    if (warns <= 0) {
      return interaction.reply({ content: '✅ У вас нет активных выговоров (0/3)!', flags: MessageFlags.Ephemeral });
    }

    const modal = new ModalBuilder()
      .setCustomId(`wn_user_submit:${type}`)
      .setTitle(type === 'work' ? 'Отработка выговора' : 'Обжалование выговора');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('wu_nick').setLabel('Ваш игровой Ник и Static').setStyle(TextInputStyle.Short).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('wu_proof')
          .setLabel(type === 'work' ? 'Доказательства отработки (ссылки)' : 'Аргументы и доказательства невиновности')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      )
    );

    return interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && customId.startsWith('wn_user_submit:')) {
    const type = customId.split(':')[1];
    const nick = interaction.fields.getTextInputValue('wu_nick');
    const proof = interaction.fields.getTextInputValue('wu_proof');
    const config = await getGuildConfig(guild.id);
    const targetChId = config?.channels?.warn_work;

    if (!targetChId) {
      return interaction.reply({ content: '❌ Канал для отработки/логов варнов не привязан в админке.', flags: MessageFlags.Ephemeral });
    }

    const { data: ticket } = await supabase
      .from('tickets_and_reports')
      .insert([{
        guild_id: guild.id,
        user_id: user.id,
        report_type: 'warn_appeal',
        status: 'pending',
        payload: { type, nick, proof }
      }])
      .select()
      .single();

    const targetCh = await guild.channels.fetch(targetChId).catch(() => null);
    if (targetCh && targetCh.isTextBased()) {
      const embed = new EmbedBuilder()
        .setTitle(type === 'work' ? `🛠 Заявка на отработку варна #${ticket.id}` : `⚖️ Обжалование варна #${ticket.id}`)
        .setColor('#FEE75C')
        .addFields(
          { name: 'Игрок', value: `${user} (\`${nick}\`)`, inline: true },
          { name: 'Тип', value: type === 'work' ? 'Отработка' : 'Обжалование', inline: true },
          { name: 'Доказательства / Описание', value: proof.slice(0, 1024), inline: false }
        )
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`wn_rev_ok:${ticket.id}`).setLabel('Принять (Снять 1 варн)').setEmoji('✅').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`wn_rev_no:${ticket.id}`).setLabel('Отклонить').setEmoji('❌').setStyle(ButtonStyle.Danger)
      );

      await targetCh.send({ embeds: [embed], components: [row] });
    }

    return interaction.reply({ content: '✅ Ваша заявка отправлена отделу Discipline на рассмотрение!', flags: MessageFlags.Ephemeral });
  }

  // ================= 3. ПРОВЕРКА ОТРАБОТКИ / ОБЖАЛОВАНИЯ =================
  if (interaction.isButton() && (customId.startsWith('wn_rev_ok:') || customId.startsWith('wn_rev_no:'))) {
    const canWarn = await hasPermission(member, 'perm_warn_manage');
    if (!canWarn) {
      return interaction.reply({ content: '⛔ У вас нет прав рассматривать отработки и обжалования варнов.', flags: MessageFlags.Ephemeral });
    }

    const [action, ticketId] = customId.split(':');
    const { data: ticket } = await supabase.from('tickets_and_reports').select('*').eq('id', ticketId).single();
    if (!ticket || ticket.status !== 'pending') {
      return interaction.reply({ content: '⚠️ Заявка уже рассмотрена.', flags: MessageFlags.Ephemeral });
    }

    const isOk = action === 'wn_rev_ok';
    await supabase.from('tickets_and_reports').update({ status: isOk ? 'approved' : 'rejected', reviewer_id: user.id }).eq('id', ticket.id);

    const config = await getGuildConfig(guild.id);
    const targetMember = await guild.members.fetch(ticket.user_id).catch(() => null);

    if (isOk) {
      const { data: uRow } = await supabase.from('users').select('warns').eq('discord_id', ticket.user_id).single();
      const newWarns = Math.max(0, (uRow?.warns || 1) - 1);
      await supabase.from('users').update({ warns: newWarns }).eq('discord_id', ticket.user_id);
      await syncWarnRoles(targetMember, config, newWarns);

      if (targetMember) {
        await targetMember.send(`✅ Ваша заявка на снятие выговора одобрена (${user.tag})! Активных выговоров: **${newWarns}/3**.`).catch(() => null);
      }
        } else if (targetMember) {
      await targetMember.send(`❌ Ваша заявка на отработку/обжалование выговора отклонена (${user.tag}).`).catch(() => null);
    }

    const updatedEmbed = EmbedBuilder.from(interaction.message.embeds[0])
      .setColor(isOk ? '#57F287' : '#ED4245')
      .setFooter({ text: `${isOk ? 'Одобрил' : 'Отклонил'}: ${user.tag}` });

    return interaction.update({ embeds: [updatedEmbed], components: [] });
  }
}

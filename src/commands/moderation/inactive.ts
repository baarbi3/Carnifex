
import {
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ComponentType,
  GuildMember,
} from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName("inactive-purge")
  .setDescription("Find unverified members who have been in the server for over 14 days")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.inGuild() || !interaction.guild) {
    return interaction.reply({
      content: 'This command only works in servers.',
      ephemeral: true,
    });
  }

  await interaction.deferReply();

  const guild = interaction.guild;

  await interaction.editReply("Starting operation... Fetching members.");

  const verifiedRoleIds = [
    "1564138868553424996",
    "1564138868540710985",
    "1564138868540710983",
    "1573253486445986063"
  ];

  const cutoff = Date.now() - (14 * 24 * 60 * 60 * 1000);

  const unverifiedMembers: GuildMember[] = [];

  let after: string | undefined;
  let scanned = 0;

  try {
    while (true) {
      const batch = await guild.members.list({
        limit: 1000,
        after,
      });

      if (batch.size === 0) break;

      const eligible = batch.filter(member => {
        const hasVerifiedRole = verifiedRoleIds.some(roleId =>
          member.roles.cache.has(roleId)
        );

        const joinedLongEnoughAgo =
          member.joinedTimestamp !== null &&
          member.joinedTimestamp < cutoff;

        const notBot = !member.user.bot;

        return !hasVerifiedRole && joinedLongEnoughAgo && notBot;
      });

      unverifiedMembers.push(...eligible.values());

      scanned += batch.size;

      await interaction.editReply(
        `Scanning members... ${scanned} checked, ${unverifiedMembers.length} eligible.`
      );

      const lastMember = batch.last();

      if (!lastMember || batch.size < 1000) break;

      after = lastMember.id;
    }

    if (unverifiedMembers.length === 0) {
      return interaction.editReply(
        `Scan complete. No eligible members found. (${scanned} members scanned)`
      );
    }

    const memberList = unverifiedMembers.map(member =>
      `• ${member.user} (\`${member.id}\`)`
    );

    const embeds: EmbedBuilder[] = [];
    let currentDescription = '';

    for (const entry of memberList) {
      if (currentDescription.length + entry.length + 1 > 4000) {
        embeds.push(
          new EmbedBuilder()
            .setTitle(`Inactive Purge Preview (${embeds.length + 1})`)
            .setDescription(currentDescription)
            .setColor("Orange")
        );

        currentDescription = '';
      }

      currentDescription += `${entry}\n`;
    }

    if (currentDescription) {
      embeds.push(
        new EmbedBuilder()
          .setTitle(`Inactive Purge Preview (${embeds.length + 1})`)
          .setDescription(currentDescription)
          .setColor("Orange")
      );
    }

    embeds[embeds.length - 1].setFooter({
      text: `${unverifiedMembers.length} eligible | ${scanned} members scanned`,
    });

    const confirmKick = new ButtonBuilder()
      .setCustomId(`confirm_purge_${interaction.id}`)
      .setLabel('Kick')
      .setStyle(ButtonStyle.Danger);

    const row = new ActionRowBuilder<ButtonBuilder>()
      .addComponents(confirmKick);

    const message = await interaction.editReply({
      content: "Scan complete. Review the members before proceeding:",
      embeds: embeds.slice(0, 10),
      components: [row],
    });

    const collector = message.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 60_000,
    });

    collector.on('collect', async buttonInteraction => {
      if (buttonInteraction.user.id !== interaction.user.id) {
        return buttonInteraction.reply({
          content: "Only the administrator who initiated this purge can confirm it.",
          ephemeral: true,
        });
      }

      if (buttonInteraction.customId !== `confirm_purge_${interaction.id}`) {
        return;
      }

      collector.stop('confirmed');

      await buttonInteraction.update({
        content: "Purge confirmed. Starting removal...",
        embeds: [],
        components: [],
      });

      let kicked = 0;
      let skipped = 0;
      let failed = 0;

      for (const member of unverifiedMembers) {
        try {
          // Verify the member still exists.
          const currentMember = await guild.members.fetch(member.id)
            .catch(() => null);

          if (!currentMember) {
            skipped++;
            continue;
          }

          member.dmChannel?.send("You were kicked from Agora discord for being 14 days old and not creating a ticket.")

          // Recheck eligibility in case their roles changed.
          const hasVerifiedRole = verifiedRoleIds.some(roleId =>
            currentMember.roles.cache.has(roleId)
          );

          if (
            hasVerifiedRole ||
            currentMember.user.bot ||
            currentMember.joinedTimestamp === null ||
            currentMember.joinedTimestamp >= cutoff
          ) {
            skipped++;
            continue;
          }

          await currentMember.kick('Inactive verification purge');
          kicked++;

        } catch (error) {
          console.error(`Failed to kick ${member.id}:`, error);
          failed++;
        }
      }

      await buttonInteraction.editReply({
        content:
          `**Purge completed.**\n\n` +
          `Kicked: ${kicked}\n` +
          `Skipped: ${skipped}\n` +
          `Failed: ${failed}`,
      });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'confirmed') return;

      confirmKick.setDisabled(true);

      await interaction.editReply({
        components: [
          new ActionRowBuilder<ButtonBuilder>()
            .addComponents(confirmKick)
        ],
      }).catch(() => {});
    });

  } catch (error) {
    console.error("Inactive purge error:", error);

    await interaction.editReply({
      content: "An error occurred while scanning members. Check the console.",
      embeds: [],
      components: [],
    });
  }
}


import {
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder,
  EmbedBuilder,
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
    "1564138868540710983"
  ];

  const cutoff = Date.now() - (14 * 24 * 60 * 60 * 1000);

  const unverifiedMembers = [];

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
      
        const stillInServer = member.guild.id === guild.id;
      
        return (
          !hasVerifiedRole &&
          joinedLongEnoughAgo &&
          notBot &&
          stillInServer
        );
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

    // Discord embed descriptions have a 4096-character limit.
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

    await interaction.editReply({
      content: "Scan complete. These members are eligible for removal:",
      embeds: embeds.slice(0, 10),
    });

  } catch (error) {
    console.error("Inactive purge error:", error);

    await interaction.editReply({
      content: "An error occurred while scanning members. Check the console.",
      embeds: [],
    });
  }
}

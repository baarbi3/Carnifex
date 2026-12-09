import { ChatInputCommandInteraction, CommandInteraction, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { sendEmbed } from '../../utils/embedBuilder';

export const data = new SlashCommandBuilder()
  .setName("ban")
  .setDescription("Ban the tagged user")
  .addUserOption(option => 
    option.setName("target")
    .setDescription("The user you want to ban")
    .setRequired(true)
  ).addStringOption(option => 
    option.setName("reason")
    .setDescription("Write a short reason for the ban")
    .setRequired(true)
  ).setDefaultMemberPermissions(PermissionFlagsBits.BanMembers);

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply();

  if (!interaction.guild) {
    const error = sendEmbed({ title: "Error", description: "This command is only available to guilds" })
    return interaction.editReply({embeds: [error]})
  }

  const target = interaction.options.getUser('target');
  const reason = interaction.options.getString('reason');
  
  try {
    if (!target || !reason){ 
      return interaction.editReply("COMMAND FAILED: REASON OR TARGET NOT PROVIDED");
    }

    if (target.username == "baarbi3") {
      return interaction.editReply("COMMAND FAILED: You can't ban the Giga");
    }

    // 1. Check if the user is currently in the server (returns null instead of crashing)
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
      
    // 2. Only DM if they are in the server, and ignore errors if their DMs are closed
    if (member) {
      await target
        .send(`You were banned from **${interaction.guild.name}** for the reason: ${reason}`)
        .catch(() => null);
    }

    await interaction.guild?.members.ban(target, {reason: reason});

    const message = sendEmbed({ title: "Banned User", description: `The user ${target} has been banned for the reason: ${reason}`});
    await interaction.editReply({ embeds: [message] })
  } catch (error) {
      console.error(error);
      await interaction.editReply({ 
          content: 'Failed to ban the user. Check my permissions or role hierarchy.', 
      });
  }

}
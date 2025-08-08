
import { Character } from "@elizaos/core";
import fs from "fs";
import path from "path";
import yargs from "yargs";

export function parseArguments(): {
  character?: string;
  characters?: string;
} {
  try {
    return yargs(process.argv.slice(2))
      .option("character", {
        type: "string",
        description: "Path to the character JSON file",
      })
      .option("characters", {
        type: "string",
        description: "Comma separated list of paths to character JSON files",
      })
      .parseSync();
  } catch (error) {
    console.error("Error parsing arguments:", error);
    return {};
  }
}

export async function loadCharacters(
  charactersArg: string
): Promise<Character[]> {
  let characterPaths = charactersArg?.split(",").map((filePath) => {
    if (path.basename(filePath) === filePath) {
      filePath = "../characters/" + filePath;
    }
    return path.resolve(process.cwd(), filePath.trim());
  });

  const loadedCharacters = [];

  if (characterPaths?.length > 0) {
    for (const path of characterPaths) {
      try {
        const character = JSON.parse(fs.readFileSync(path, "utf8"));

        // Character validation removed for elizaos 1.3.2 compatibility

        loadedCharacters.push(character);
      } catch (e) {
        console.error(`Error loading character from ${path}: ${e}`);
        // don't continue to load if a specified file is not found
        process.exit(1);
      }
    }
  }

  return loadedCharacters;
}

export function getTokenForProvider(
  provider: string,
  character: Character
) {
  // Simplified token provider for elizaos 1.3.2 compatibility
  const secrets = character.settings?.secrets as any;
  
  switch (provider) {
    case "openai":
      return secrets?.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
    case "anthropic":
      return secrets?.ANTHROPIC_API_KEY || secrets?.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY;
    case "groq":
      return secrets?.GROQ_API_KEY || process.env.GROQ_API_KEY;
    default:
      return secrets?.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  }
}

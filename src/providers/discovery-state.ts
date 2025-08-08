import { Provider, IAgentRuntime, Memory, State, elizaLogger } from "@elizaos/core";

const VALID_STAGES = [
    "trust_building",
    "situation_discovery",
    "lifestyle_discovery",
    "readiness_discovery",
    "priorities_discovery",
    "needs_matching",
    "info_sharing",
    "schedule_visit",
    "visit_transition"
] as const;

type Stage = typeof VALID_STAGES[number];

interface MessageMetadata {
    stage?: Stage;
    status?: string;
    askedQuestion?: string;
}

export const discoveryStateProvider: Provider = {
    name: "discovery-state",
    get: async (runtime: IAgentRuntime, message: Memory, state: State) => {
        const entityId = message.entityId;
        elizaLogger.info("Getting discovery state from message history");
        
        // Get or create discovery state from memory
        const allMemories = await runtime.getMemories({
            roomId: message.roomId,
            count: 50,
            unique: false,
            tableName: "memories"
        });
        
        // Filter memories to only include those from this specific user or agent
        const existingState = allMemories.filter(mem => 
            mem.entityId === entityId || mem.entityId === message.agentId
        );
        
        elizaLogger.info(`Found ${existingState.length} messages in history`);
        
        // Parse previous conversation for discovery state
        const discoveryState = {
            currentStage: "trust_building" as Stage,
            questionsAsked: [],
            identifiedNeeds: [],
            concernsShared: [],
            readyForVisit: false,
            visitScheduled: false,
            userStatus: "" // New field to track user status
        };
        
        // Process messages from oldest to newest to preserve latest stage transitions
        const sortedMemories = existingState.sort((a, b) => 
            new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
        );
        
        let currentStage: Stage = "trust_building";
        
        for (const mem of sortedMemories) {
            const metadata = mem.content.metadata as MessageMetadata | undefined;
            
            // Track stage transitions from agent messages
            if (metadata?.stage && mem.entityId === message.agentId && VALID_STAGES.includes(metadata.stage as Stage)) {
                currentStage = metadata.stage as Stage;
                discoveryState.currentStage = currentStage;
                elizaLogger.info(`Found stage transition to: ${currentStage}`);
            }
            
            // Track status updates
            if (metadata?.status) {
                discoveryState.userStatus = metadata.status;
                elizaLogger.info(`Found status update: ${metadata.status}`);
            }
            
            // Extract concerns and needs from user responses
            if (mem.entityId === entityId && mem.content.text) {
                const text = mem.content.text.toLowerCase();
                
                // Simple keyword extraction for concerns
                if (text.includes('worry') || text.includes('concern') || text.includes('afraid')) {
                    discoveryState.concernsShared.push(mem.content.text);
                }
                
                // Simple keyword extraction for needs
                if (text.includes('need') || text.includes('want') || text.includes('important')) {
                    discoveryState.identifiedNeeds.push(mem.content.text);
                }
            }
        }
        
        elizaLogger.info(`Current discovery state - Stage: ${discoveryState.currentStage}, Concerns: ${discoveryState.concernsShared.length}, Needs: ${discoveryState.identifiedNeeds.length}`);
        
        return discoveryState as any;
    }
};

// Utility functions for user response persistence
export async function saveUserResponse(runtime: IAgentRuntime, message: Memory, stage: string, userResponse: string) {
    elizaLogger.info(`Saving user response for stage ${stage}: ${userResponse}`);
    
    await runtime.createMemory({
        roomId: message.roomId,
        entityId: message.entityId,
        agentId: message.agentId,
        content: {
            text: `[Discovery Response] ${userResponse}`,
            metadata: {
                discoveryStage: stage,
                userResponse: userResponse,
                timestamp: new Date().toISOString()
            }
        }
    }, "memories");
}

export async function getUserResponses(runtime: IAgentRuntime, message: Memory) {
    const allMemories = await runtime.getMemories({
        roomId: message.roomId,
        count: 100,
        unique: false,
        tableName: "memories"
    });
    
    // Filter memories to only include those from this specific user or agent
    const memories = allMemories.filter(mem => 
        mem.entityId === message.entityId || mem.entityId === message.agentId
    );
    
    const userResponses: { [key: string]: string[] } = {
        contact_info: [],
        situation: [],
        lifestyle: [],
        readiness: [],
        priorities: [],
        qa_entry: [],
        comprehensive_record: []
    };
    
    for (const mem of memories) {
        const metadata = mem.content.metadata as any;
        if (metadata?.discoveryStage && metadata?.userResponse) {
            const stage = metadata.discoveryStage;
            if (userResponses[stage]) {
                userResponses[stage].push(metadata.userResponse);
            }
        }
    }
    
    elizaLogger.info(`Retrieved user responses: ${JSON.stringify(userResponses)}`);
    return userResponses;
}

// New utility function to update user status
export async function updateUserStatus(runtime: IAgentRuntime, message: Memory, statusUpdate: string) {
    elizaLogger.info(`Updating user status: ${statusUpdate}`);
    
    await runtime.createMemory({
        roomId: message.roomId,
        entityId: message.entityId,
        agentId: message.agentId,
        content: {
            text: `[Status Update] ${statusUpdate}`,
            metadata: {
                status: statusUpdate,
                timestamp: new Date().toISOString()
            }
        }
    }, "memories");
}
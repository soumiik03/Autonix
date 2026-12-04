import mongoose from 'mongoose';

const agentSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    name: {
        type: String,
        required: true,
    },
    knowledgeBase:{
        type: String,
    },
    instructions: {
        type: String,
        required: true,
    },
    tools:[{
        type: String,
        trim: true

    }],
    isActive: {
        type: Boolean,
        default: true,
    },        
}, { timestamps: true });

agentSchema.index({ userId: 1, name: 1 }, { unique: true });

const Agent = mongoose.model('Agent', agentSchema);
export default Agent;

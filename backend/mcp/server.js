import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { TavilySearch } from "@langchain/tavily";
import jwt from "jsonwebtoken"
import connectDb from "../config/db.js"

 const server = new McpServer({
    name: "autonix",
    version: "1.0.0",
  });


const verifyAuthToken=(token)=>{
    const payload=jwt.verify(token,process.env.MCP_AUTH_SECRET,{
        algorithms:["HS256"],
        issuer:"Autonix-backend",
        audience:"autonix-mcp"
    })
    return payload.sub
}

const getGoogleOauthclient=async(userId,requiredService)=>{
    connectDb()
    const integration=await Integration.findOne({
        userId,
        provider:"google",
        services:requiredService
    }).select("+tokens.refreshToken")
    if(!integration || !integration.tokens.refreshToken){
        throw new Error(`Google ${requiredService}is not connected or its refresh token is unavailable`)
    }
    const refresh_token=decrypt(integration?.tokens?.refreshToken)
    const OAuthToken=new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
    )
    OAuthToken.setCredentials({refresh_token})
    return OAuthToken
}

server.registerTool(
    "web_search",
    {
        description:"Search the web for current information and news",
        inputSchema:z.object(
            {
                query:z.string()
            }
        )
    },
    async({query})=>{
        try {
            const tavilySearch = new TavilySearch({
                maxResults: 5,
                topic: "general",
            });
            const result=await tavilySearch.invoke({query})
            return{
                content:[
                    {
                        type:"text",
                        text:JSON.stringify(result)
                    }
                ]
            }
        } catch (error) {
            console.error(error)
            return{
                content:[
                    {
                        type:"text",
                        text:"web search failed"
                    }
                ]
            }
        }
    }

)

server.registerTool(
    "send_email",
    {
        description:"Send an email through the authenticated user's connected Gmail accout.Only execute after explicit user approval ",
        inputSchema:z.object(
            {   
                authToken:z.string().min(1),
                to:z.string().email(),
                subject:z.string().trim().min(1).max(200),
                body:z.string().trim().min(1).max(2000)
            }
        )
    },
    async({authToken,to,subject,body})=>{
        try {
            const userId=verifyAuthToken(authToken)
            const oauthClient=await getGoogleOauthclient(userId,"gmail")
            const gmail=google.gmail({
                version:"v1",
                auth:oauthClient
            })
            const base64Subject = Buffer.from(subject,"utf8").toString("base64");
            const encodedSubject = `=?utf-8?B?${base64Subject}?=`;

            const emailLines = [
                `To: ${to}`,
                `Subject: ${encodedSubject}`,
                "MIME-Version: 1.0",
                "Content-Type: text/plain; charset=utf-8",
                "Content-Transfer-Encoding: 7bit",
                "",
                Buffer.from(body,"utf8").toString("base64")
            ];
            const rawEmail = emailLines.join("\r\n");
            const encodedMessage = Buffer.from(rawEmail,"utf8")
                .toString("base64")
                .replace(/\+/g, "-")
                .replace(/\//g, "_")
                .replace(/=+$/, "");

            const response=await gmail.users.messages.send({
                userId:"me",
                requestBody:{raw:encodedMessage}
            })

            return{
                content:[
                    {
                        type:"text",
                        text:JSON.stringify({
                            success:true,
                            message:"Email sent successfully",
                            messageId:response?.data?.id,
                            recipent:to,
                            subject
                        })
                    }
                ]
            }

        } catch (error) {
            console.error(error)
            return{
                content:[
                    {
                        type:"text",
                        text:"send email  failed"
                    }
                ]
            }
        }
    }

)   

const main=async()=>{
    const transport=new StdioServerTransport()
    await server.connect(transport)
    console.error("Mcp Server started successfully")
}  

main().catch((error)=>{
    console.error("mcp server error",error)
    process.exit(1)
})

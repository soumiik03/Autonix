import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { TavilySearch } from "@langchain/tavily";
import jwt from "jsonwebtoken"
import { connectDb } from "../config/db.js"
import { google } from "googleapis";
import Integration from "../models/Integration.model.js";
import { decrypt } from "../config/encrypt-decrypt.js";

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

const getHeader=(headers=[],name)=>{
    const header=headers.find((h)=>h.name.toLowerCase()===name.toLowerCase())
    return header?.value || ""
}


const getGoogleOauthclient=async(userId,requiredService)=>{
    await connectDb()
    const integration=await Integration.findOne({
        userId,
        provider:"google",
        services:requiredService
    }).select("+token.refreshToken")
    if(!integration || !integration.token?.refreshToken){
        throw new Error(`Google ${requiredService}is not connected or its refresh token is unavailable`)
    }
    const refresh_token=decrypt(integration.token.refreshToken)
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
        description:"Send an email through the authenticated user's connected Gmail account.",
        inputSchema:z.object(
            {   
                authToken:z.string().min(1),
                to:z.string().email(),
                subject:z.string().trim().max(200).optional().default(""),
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
                "Content-Transfer-Encoding: base64",
                "",
                Buffer.from(body,"utf8").toString("base64")
            ];
            const rawEmail = emailLines.join("\r\n");
            const encodedMessage = Buffer.from(rawEmail,"utf8")
                .toString("base64url")
                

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
                        text:JSON.stringify({success:false,error:"send email failed"})
                    }
                ]
            }
        }
    }

)   

server.registerTool(
    "create_calender_event",
    {
        description:"Create an event in the authenticated user's connected Google Calendar.",
        inputSchema:z.object(
            {   
                authToken:z.string().min(1),
                summary:z.string().trim().min(1).max(200).describe("Title of the calendar event"),
                description:z.string().trim().max(2000).optional().describe("Optional details about the event"),
                startDateTime:z.string().datetime({offset:true}).describe("Event start date and time in ISO 8601 format"),
                endDateTime:z.string().datetime({offset:true}).describe("Event end date and time in ISO 8601 format"),
                timeZone:z.literal("Asia/Kolkata").describe("Event time zone, fixed to Asia/Kolkata")
            }
        )
    },
    async({authToken,summary,description,startDateTime,endDateTime,timeZone})=>{
        try {
            const userId=verifyAuthToken(authToken)
            const oauthClient=await getGoogleOauthclient(userId,"google_calender")
            const start=new Date(startDateTime)
            const end=new Date(endDateTime)

            if(end<=start){
                return{
                    content:[
                        {
                            type:"text",
                            text:"The event end time must be later than the start time"
                        }
                    ]
                }
            }
            if(start<= new Date()){
                return{
                    content:[
                        {
                            type:"text",
                            text:"The event start time must be in the future"
                        }
                    ]
                }
            }

            const calendar=google.calendar({
                version:"v3",
                auth:oauthClient
            })
            
            const response=await calendar.events.insert({
                calendarId:"primary",
                requestBody:{
                    summary,
                    ...(description?{description}:{}),
                    start:{dateTime:start.toISOString(),timeZone},
                    end:{dateTime:end.toISOString(),timeZone}
                }
            })

            
            return{
                content:[
                    {
                        type:"text",
                        text:JSON.stringify({
                            success:true,
                            message:"Calender event created successfully",
                            event:{
                                id:response.data.id,
                                summary:response.data.summary,
                                start:response.data.start,
                                end:response.data.end,
                                htmlLink:response.data.htmlLink
                            }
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
                        text:JSON.stringify({success:false,error:"create event failed"})
                    }
                ]
            }
        }
    }

) 

server.registerTool(
    "list_calendar_events",
    {
        description:"List events from the authenticated user's connected Google Calendar",
        inputSchema:z.object(
            {
                authToken:z.string().min(1),
                timeMin:z.string().datetime({offset:true}).optional(),
                timeMax:z.string().datetime({offset:true}).optional(),
                query:z.string().optional(),
                maxResults:z.number().int().min(1).max(250).optional().default(10),
                pageToken:z.string().optional()
            }
        )
    },
    async({authToken,timeMin,timeMax,query,maxResults,pageToken})=>{
        try {
            const userId=verifyAuthToken(authToken)
            const oauthClient=await getGoogleOauthclient(userId,"google_calender")
            const calendar=google.calendar({
                version:"v3",
                auth:oauthClient
            })

            const listResponse=await calendar.events.list({
                calendarId:"primary",
                ...(timeMin ? {timeMin} : {}),
                ...(timeMax ? {timeMax} : {}),
                ...(query ? {q:query} : {}),
                maxResults,
                singleEvents:true,
                orderBy:"startTime",
                ...(pageToken ? {pageToken} : {})
            })

            const events=(listResponse.data.items || []).map((event)=>({
                id:event.id,
                summary:event.summary || "(No title)",
                description:event.description || "",
                start:event.start,
                end:event.end,
                htmlLink:event.htmlLink,
                status:event.status
            }))

            return{
                content:[
                    {
                        type:"text",
                        text:JSON.stringify({
                            success:true,
                            count:events.length,
                            nextPageToken:listResponse.data.nextPageToken || null,
                            events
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
                        text:"list calendar events failed"
                    }
                ]
            }
        }
    }
)

server.registerTool(
    "list_emails",
    {
        description:"List emails from the authenticated user's connected Gmail account",
        inputSchema:z.object(
            {   
                authToken:z.string().min(1),
                query:z.string().optional().default(""),
                maxResults:z.number().int().min(1).max(100).optional().default(10),
                pageToken:z.string().optional()
            }
        )
    },
    async({authToken,query,maxResults,pageToken})=>{
        try {
            const userId=verifyAuthToken(authToken)
            const oauthClient=await getGoogleOauthclient(userId,"gmail")

            const gmail=google.gmail({
                version:"v1",
                auth:oauthClient
            })
            
            const listResponse=await gmail.users.messages.list({
                userId:"me",
                q:query,
                maxResults,
                ...(pageToken ? {pageToken} : {})
            })

            const messagesRef=listResponse.data.messages || []

            const emails=await Promise.all(
                messagesRef.map(async(ref)=>{
                    const response=await gmail.users.messages.get({
                        id:ref.id,
                        userId:"me",
                        format:"metadata",
                        metadataHeaders:["From","To","Subject","Date"]
                    })
                    const message=response?.data
                    const headers=message?.payload?.headers || []
                    const getHeader=(headers,name)=>{
                        return headers.find(
                            (header)=>header.name?.toLowerCase()===name.toLowerCase()
                        )?.value || ""
                    }
                    return{
                        id:message.id,
                        threadId:message.threadId,
                        from:getHeader(headers,"From"),
                        to:getHeader(headers,"To"),
                        subject:getHeader(headers,"Subject") || "(No subject)",
                        date:getHeader(headers,"Date"),
                        snippet:message.snippet || "",
                        unread:(message.labelIds || []).includes("UNREAD")
                    }
                })
            )
            
            return{
                content:[
                    {
                        type:"text",
                        text:JSON.stringify({
                            success:true,
                            query,
                            count:emails.length,
                            nextPageToken:listResponse.data.nextPageToken || null,
                            emails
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
                        text:"list email failed"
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

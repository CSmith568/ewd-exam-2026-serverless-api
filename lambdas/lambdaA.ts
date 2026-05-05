import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import { Schedule, DBSchedule } from "../shared/types";

const client = createDDbDocClient() as any;


export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    const cinemaId = event.pathParameters?.cinemaId;
    const movieId = event.queryStringParameters?.movieId;

    if (!cinemaId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ message: "cinemaId is required" }),
      };
    }

    const result = await client.send(
      new QueryCommand({
        TableName: "CinemaTable",
        KeyConditionExpression: "pk = :pk",
        ExpressionAttributeValues: {
          ":pk": `s#${cinemaId}`,
        },
      })
    );

    const items = result.Items as DBSchedule[] | undefined;

    if (!items || items.length === 0) {
      return {
        statusCode: 404,
        body: JSON.stringify({
          message: `No schedules found for cinema ${cinemaId}`,
        }),
      };
    }

    // If a movieId is provided, it only return the screen number for that movie
    if (movieId) {
      const match = items.find(
        (item) => item.sk === `s#${movieId}`
      );

      if (!match) {
        return {
          statusCode: 404,
          body: JSON.stringify({
            message: `Movie ${movieId} is not showing in cinema ${cinemaId}`,
          }),
        };
      }

      return {
        statusCode: 200,
        body: JSON.stringify({ screenNo: match.screenNo }),
      };
    }

    // Return all schedules for the cinema
    const schedules: Schedule[] = items.map((item) => ({
      cinemaId,
      movieId: item.sk.replace("s#", ""),
      screenNo: item.screenNo,
    }));

    return {
      statusCode: 200,
      body: JSON.stringify(schedules),
    };
  } catch (error) {
    console.error(error);
    return {
      statusCode: 500,
      body: JSON.stringify({ message: "Internal server error" }),
    };
  }
};

function createDDbDocClient() {
  const ddbClient = new DynamoDBClient({ region: process.env.REGION });}

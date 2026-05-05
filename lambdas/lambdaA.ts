import { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  QueryCommand,
  QueryCommandInput,
  GetCommand,
} from "@aws-sdk/lib-dynamodb";
import { Schedule } from "aws-cdk-lib/aws-events";

const client = createDDbDocClient();

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    // Query schedules by cinemaId
    const cinemaId = event.queryStringParameters?.cinemaId;
    if (!cinemaId) {
      return { statusCode: 400, body: "cinemaId is required" };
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

    return {
      statusCode: 200,
      body: JSON.stringify(result.Items),
    };
  } catch {
    return { statusCode: 500, body: "error" };
  }
};


function createDDbDocClient() {
  const ddbClient = new DynamoDBClient({ region: process.env.REGION });
  const marshallOptions = {
    convertEmptyValues: true,
    removeUndefinedValues: true,
    convertClassInstanceToMap: true,
  };
  const unmarshallOptions = {
    wrapNumbers: false,
  };
  const translateConfig = { marshallOptions, unmarshallOptions };
  return DynamoDBDocumentClient.from(ddbClient, translateConfig);
}

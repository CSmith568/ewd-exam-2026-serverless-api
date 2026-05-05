import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand, PutCommand } from "@aws-sdk/lib-dynamodb";

const client = DynamoDBDocumentClient.from(
  new DynamoDBClient({ region: process.env.REGION })
);

export const handler = async (event: any) => {
  try {
    // only admin can add 
    const claims =
      event?.requestContext?.authorizer?.jwt?.claims ||
      event?.requestContext?.authorizer?.claims ||
      {};

    const username =
      claims["cognito:username"] || claims["username"] || claims["email"];

    if (!username) {
      return { statusCode: 401, body: JSON.stringify({ message: "Not authenticated" }) };
    }

    if (username !== "admin") {
      return { statusCode: 403, body: JSON.stringify({ message: "Forbidden" }) };
    }

    // read body (no validation needed)
    const body = event.body ? JSON.parse(event.body) : {};
    const cinemaId = body.cinemaId;
    const movieId = body.movieId;
    const screenNo = body.screenNo;

    const pk = `s#${cinemaId}`;
    const sk = `s#${movieId}`;

    // same cinema + screenNo 
    const existing = await client.send(
      new QueryCommand({
        TableName: process.env.TABLE_NAME,
        KeyConditionExpression: "pk = :pk",
        ExpressionAttributeValues: { ":pk": pk },
      })
    );

    const taken = (existing.Items || []).some((i: any) => i.screenNo === screenNo);
    if (taken) {
      return {
        statusCode: 409,
        body: JSON.stringify({ message: "Schedule already exists for that cinema and screen" }),
      };
    }

    //save (also prevents overwriting same pk+sk)
    await client.send(
      new PutCommand({
        TableName: process.env.TABLE_NAME,
        Item: { pk, sk, screenNo },
        ConditionExpression: "attribute_not_exists(pk) AND attribute_not_exists(sk)",
      })
    );

    return {
      statusCode: 201,
      body: JSON.stringify({ cinemaId, movieId, screenNo }),
    };
  } catch (e: any) {
    if (e?.name === "ConditionalCheckFailedException") {
      return { statusCode: 409, body: JSON.stringify({ message: "Schedule already exists" }) };
    }
    return { statusCode: 500, body: JSON.stringify({ message: "error" }) };
  }
};
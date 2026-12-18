
exports.handler = async function (event) {
  const headers = {
    "Content-Type": "application/json"
  };

  function respond(statusCode, data) {
    return {
      statusCode,
      headers,
      body: JSON.stringify(data)
    };
}

// Temporary configuration health check
if (event.httpMethod === "GET") {
  return respond(200, {
    success: true,
    appsScriptUrlConfigured: Boolean(process.env.APPS_SCRIPT_URL),
    websiteSecretConfigured: Boolean(process.env.WEBSITE_INTAKE_SECRET)
  });
}

  if (event.httpMethod !== "POST") {
    return respond(405, {
      success: false,
      message: "Method not allowed."
    });
  }

  try {
    if (!process.env.APPS_SCRIPT_URL ||
        !process.env.WEBSITE_INTAKE_SECRET) {
      throw new Error("Server configuration is incomplete.");
    }

    const data = JSON.parse(event.body || "{}");

    const requiredFields = [
      "customerName",
      "email",
      "phone",
      "service",
      "preferredDate",
      "preferredTime",
      "existingProducts",
      "photoData",
      "photoName",
      "photoType"
    ];

    for (const field of requiredFields) {
      if (!data[field]) {
        return respond(400, {
          success: false,
          message: "Please complete all required fields."
        });
      }
    }

    if (!["image/jpeg", "image/png"].includes(data.photoType)) {
      return respond(400, {
        success: false,
        message: "Only JPG and PNG photos are accepted."
      });
    }

    if (
      typeof data.photoData !== "string" ||
      data.photoData.length > 5600000
    ) {
      return respond(413, {
        success: false,
        message: "The optimized photo is too large. Please try another photo."
      });
    }

    const payload = {
      secret: process.env.WEBSITE_INTAKE_SECRET,
      customerName: String(data.customerName).trim(),
      email: String(data.email).trim(),
      phone: String(data.phone).trim(),
      service: String(data.service).trim(),
      preferredDate: String(data.preferredDate),
      preferredTime: String(data.preferredTime),
      existingProducts: String(data.existingProducts).trim(),
      notes: String(data.notes || ""),
      photoData: data.photoData,
      photoName: String(data.photoName),
      photoType: data.photoType
    };

    const response = await fetch(
      process.env.APPS_SCRIPT_URL,
      {
        method: "POST",
        redirect: "follow",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      }
    );

    const responseText = await response.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch (error) {
      throw new Error(
        "Google Apps Script returned an unexpected response."
      );
    }

    if (!result.success) {
      return respond(400, {
        success: false,
        message: result.message || "The appointment request could not be saved."
      });
    }

    return respond(200, {
      success: true,
      requestId: result.requestId
    });

  } catch (error) {
    console.error("Appointment request error:", error.message);

    return respond(500, {
      success: false,
      message: "We could not submit your request. Please try again."
    });
  }
};
// Refresh production deployment with updated environment settings.

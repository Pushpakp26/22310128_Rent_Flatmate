import { sendEmail } from '../config/mailer.js';
import prisma from '../config/db.js';

export async function notifyOwnerOfNewInterest(interestId) {
  try {
    // 1. Fetch interest details, owner info, tenant info, and listing
    const interest = await prisma.interest.findUnique({
      where: { id: interestId },
      include: {
        tenant: {
          include: { tenantProfile: true }
        },
        listing: {
          include: { owner: true }
        }
      }
    });

    if (!interest || !interest.listing || !interest.tenant) {
      console.warn(`[Notification] Interest record ${interestId} not found or incomplete.`);
      return;
    }

    const tenant = interest.tenant;
    const owner = interest.listing.owner;
    const listing = interest.listing;

    if (!tenant.tenantProfile) {
      console.warn(`[Notification] Tenant profile not found for user ${tenant.id}.`);
      return;
    }

    // Get compatibility score
    const compatScore = await prisma.compatibilityScore.findUnique({
      where: {
        tenantProfileId_listingId: {
          tenantProfileId: tenant.tenantProfile.id,
          listingId: listing.id
        }
      }
    });

    const score = compatScore ? compatScore.score : 0;
    const explanation = compatScore ? compatScore.explanation : 'No explanation available.';

    // Check if score is high (>= 80)
    if (score >= 80) {
      console.log(`[Notification] High compatibility match (${score}) detected. Emailing owner: ${owner.email}`);
      
      const subject = `🔥 High-Compatibility Match for Your Room! (Score: ${score}%)`;
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h2 style="color: #6366f1;">New Interest Expressed!</h2>
          <p>Hi <strong>${owner.name}</strong>,</p>
          <p>A tenant has expressed interest in your listing at <strong>${listing.location}</strong>.</p>
          
          <div style="background-color: #f3f4f6; padding: 15px; border-radius: 6px; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #1f2937;">Compatibility Score: <span style="color: #10b981; font-size: 24px; font-weight: bold;">${score}%</span></h3>
            <p style="font-style: italic; color: #4b5563;">"${explanation}"</p>
          </div>
          
          <h3 style="color: #1f2937;">Tenant Details:</h3>
          <ul>
            <li><strong>Name:</strong> ${tenant.name}</li>
            <li><strong>Preferred Location:</strong> ${tenant.tenantProfile.preferredLocation}</li>
            <li><strong>Budget Range:</strong> $${tenant.tenantProfile.minBudget} - $${tenant.tenantProfile.maxBudget}</li>
            <li><strong>Move-in Date:</strong> ${new Date(tenant.tenantProfile.moveInDate).toLocaleDateString()}</li>
          </ul>

          <p>Log in to your dashboard to accept or decline this interest request and start chatting!</p>
          
          <hr style="border: 0; border-top: 1px solid #e0e0e0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #9ca3af;">This is an automated email from the Room Renting Platform compatibility engine.</p>
        </div>
      `;

      await sendEmail({
        to: owner.email,
        subject,
        html
      });
    } else {
      console.log(`[Notification] Compatibility score is ${score} (below 80). Skipping email notification to owner.`);
    }
  } catch (error) {
    console.error('[Notification] Error sending new interest email:', error);
  }
}

export async function notifyTenantOfInterestUpdate(interestId) {
  try {
    const interest = await prisma.interest.findUnique({
      where: { id: interestId },
      include: {
        tenant: true,
        listing: {
          include: { owner: true }
        }
      }
    });

    if (!interest) {
      console.warn(`[Notification] Interest record ${interestId} not found.`);
      return;
    }

    const tenant = interest.tenant;
    const listing = interest.listing;
    const owner = listing.owner;
    const status = interest.status; // "ACCEPTED" or "DECLINED"

    console.log(`[Notification] Sending interest update email. Status: ${status} to tenant: ${tenant.email}`);

    let subject = '';
    let html = '';

    if (status === 'ACCEPTED') {
      subject = `🎉 Your Interest in Room at ${listing.location} was ACCEPTED!`;
      html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h2 style="color: #10b981;">Good News!</h2>
          <p>Hi <strong>${tenant.name}</strong>,</p>
          <p>Owner <strong>${owner.name}</strong> has <strong>ACCEPTED</strong> your interest in the room at <strong>${listing.location}</strong>.</p>
          
          <div style="background-color: #ecfdf5; border-left: 4px solid #10b981; padding: 15px; margin: 20px 0;">
            <p style="margin: 0; color: #065f46; font-weight: bold;">You can now chat with ${owner.name} in real-time on the platform!</p>
          </div>

          <h3 style="color: #1f2937;">Listing Summary:</h3>
          <ul>
            <li><strong>Location:</strong> ${listing.location}</li>
            <li><strong>Rent:</strong> $${listing.rent}/month</li>
            <li><strong>Room Type:</strong> ${listing.roomType}</li>
          </ul>

          <p>Log in to your dashboard and go to your Chats page to start the conversation.</p>
          
          <hr style="border: 0; border-top: 1px solid #e0e0e0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #9ca3af;">This is an automated email from the Room Renting Platform.</p>
        </div>
      `;
    } else if (status === 'DECLINED') {
      subject = `Update: Interest in Room at ${listing.location}`;
      html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h2 style="color: #ef4444;">Interest Update</h2>
          <p>Hi <strong>${tenant.name}</strong>,</p>
          <p>We wanted to let you know that the interest request you sent for the room at <strong>${listing.location}</strong> has been declined by the owner.</p>
          <p>Don't worry! There are plenty of other rooms available. Check your dashboard to view matches with other listings.</p>
          
          <hr style="border: 0; border-top: 1px solid #e0e0e0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #9ca3af;">This is an automated email from the Room Renting Platform.</p>
        </div>
      `;
    } else {
      console.warn(`[Notification] Unhandled status transition: ${status} for email notification.`);
      return;
    }

    await sendEmail({
      to: tenant.email,
      subject,
      html
    });
  } catch (error) {
    console.error('[Notification] Error sending interest update email:', error);
  }
}

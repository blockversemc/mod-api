// This file will run on Vercel's serverless platform.

const MODRINTH_SLUGS_URL = 'https://raw.githubusercontent.com/blockversemc/blockverse-mc/main/modrinth-slugs.json';
const MODRINTH_API = 'https://api.modrinth.com/v2/project/';

// Helper function to fetch and format version data for a single mod
async function fetchAndFormatModData(slug, postId, type) {
    try {
        const versionsRes = await fetch(`${MODRINTH_API}${slug}/version`);
        if (!versionsRes.ok) return [];

        const versions = await versionsRes.json();
        const formattedData = [];

        for (const version of versions) {
            const gameVersion = version.game_versions.join(', ');

            for (const file of version.files) {
                if (!file.url) continue;

                for (const dependency of version.loaders) {
                    const loader = dependency.toLowerCase().replace('neoforge', 'neoforge');
                    
                    formattedData.push({
                        PostID: postId,
                        Platform: 'java',
                        Version: gameVersion,
                        Loader: loader,
                        Link: file.url,
                        Type: type
                    });
                }
            }
        }
        return formattedData;
    } catch (error) {
        console.error(`Error processing mod ${slug}:`, error.message);
        return [];
    }
}


// The main handler function for the Vercel API endpoint
export default async function handler(req, res) {
    
    const slugListUrl = MODRINTH_SLUGS_URL; // Use the constant defined above

    try {
        const listRes = await fetch(slugListUrl);
        if (!listRes.ok) {
             res.status(500).json({ error: "Failed to fetch mod list from GitHub." });
             return;
        }
        
        const modSlugs = await listRes.json();
        
        const allDataPromises = modSlugs.map(mod => 
            fetchAndFormatModData(mod.slug, mod.post_id, mod.type || 'mod')
        );
        
        const results = await Promise.all(allDataPromises);
        
        const finalData = results.flat();

        // ----------------------------------------------------
        // !! THE FIX IS HERE !! CORS Headers to allow Blogger to access
        // ----------------------------------------------------
        res.setHeader('Access-Control-Allow-Origin', '*'); 
        res.setHeader('Access-Control-Allow-Methods', 'GET'); 
        // ----------------------------------------------------

        // Set caching headers so Vercel caches the response for up to 1 hour
        res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate'); 

        // Send the formatted data back to the website
        res.status(200).json(finalData);

    } catch (error) {
        console.error("Global API Error:", error);
        res.status(500).json({ error: "An unexpected error occurred during data fetching." });
    }
}
